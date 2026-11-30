import json
from datetime import datetime

from fastapi.testclient import TestClient

from avisa_ia import api, planilha
from avisa_ia.antifraude import RegistroHashes
from avisa_ia.pipeline import Analisador
from avisa_ia.schema import Categoria, Nivel

from conftest import ClassificadorFalso, classificacao, foto_jpeg


def _liga(monkeypatch):
    monkeypatch.setenv("AVISA_PLANILHA_URL", "https://script.google.com/macros/s/x/exec")
    monkeypatch.setenv("AVISA_PLANILHA_CHAVE", "segredo")


def test_linha_no_formato_do_dashboard(monkeypatch):
    analisador = Analisador(ClassificadorFalso(classificacao(nivel=Nivel.III)), RegistroHashes())
    resultado = analisador.analisar([foto_jpeg(1)], Categoria.BURACO, None, "abc123")
    linha = planilha.montar_linha(
        resultado, id_relato="abc123", categoria_escolhida="buraco",
        lat=-23.6, lon=-46.9, cep="06700000", agora=datetime(2026, 11, 28, 15, 0, tzinfo=planilha.FUSO),
    )
    assert linha["protocolo"] == "AVS-2026-ABC123"
    assert linha["data"] == "2026-11-28"
    assert linha["nivel"] == 3
    assert linha["status"] == "confirmado" and linha["validado_por"] == "ia"
    assert (linha["lat"], linha["lon"]) == (-23.6, -46.9)


def test_ia_diz_outro_mantem_categoria_do_morador():
    analisador = Analisador(ClassificadorFalso(classificacao(categoria=Categoria.OUTRO, categoria_confere=False)),
                            RegistroHashes())
    resultado = analisador.analisar([foto_jpeg(2)], Categoria.ESGOTO, None, "x1")
    linha = planilha.montar_linha(resultado, id_relato="x1", categoria_escolhida="esgoto", lat=None, lon=None, cep=None)
    assert linha["categoria"] == "esgoto"
    assert linha["status"] in {"aguardando", "rejeitado"}


def test_api_grava_na_planilha_depois_de_responder(monkeypatch):
    _liga(monkeypatch)
    enviados = []
    monkeypatch.setattr(planilha, "enviar", lambda linha, fotos, resultado: enviados.append((linha, fotos)))
    monkeypatch.setattr(api, "_analisador", Analisador(ClassificadorFalso(), RegistroHashes()))
    resp = TestClient(api.app).post(
        "/analisar",
        data={"categoria": "buraco", "lat": "-23.6", "lng": "-46.9", "cep": "06700000", "id_relato": "r1"},
        files={"fotos": ("a.jpg", foto_jpeg(3), "image/jpeg")},
    )
    assert resp.status_code == 200
    assert len(enviados) == 1
    linha, fotos = enviados[0]
    assert linha["id"] == "r1" and linha["lon"] == -46.9 and linha["cep"] == "06700000"
    assert len(fotos) == 1


def test_sem_configuracao_nao_grava(monkeypatch):
    monkeypatch.delenv("AVISA_PLANILHA_URL", raising=False)
    assert planilha.enviar({"id": "x"}) is False


def test_enviar_manda_chave_e_relato(monkeypatch):
    _liga(monkeypatch)
    pedidos = []

    class Resposta:
        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

        def read(self):
            return b'{"ok": true}'

    def falso_urlopen(pedido, timeout):
        pedidos.append(json.loads(pedido.data))
        return Resposta()

    monkeypatch.setattr(planilha.urllib.request, "urlopen", falso_urlopen)
    assert planilha.enviar({"id": "r9"}) is True
    assert pedidos == [{"chave": "segredo", "relato": {"id": "r9"}}]


def test_falha_da_planilha_nao_quebra(monkeypatch):
    _liga(monkeypatch)

    def cai(*a, **k):
        raise OSError("sem rede")

    monkeypatch.setattr(planilha.urllib.request, "urlopen", cai)
    assert planilha.enviar({"id": "r9"}) is False


def test_chave_de_lancamento(monkeypatch):
    monkeypatch.setattr(api, "CHAVE_LANCAMENTO", "qr123")
    monkeypatch.setattr(api, "_analisador", Analisador(ClassificadorFalso(), RegistroHashes()))
    cliente = TestClient(api.app)
    arquivos = {"fotos": ("a.jpg", foto_jpeg(4), "image/jpeg")}
    assert cliente.post("/analisar", data={"categoria": "buraco"}, files=arquivos).status_code == 401
    ok = cliente.post("/analisar", data={"categoria": "buraco"}, files=arquivos, headers={"X-Avisa-Chave": "qr123"})
    assert ok.status_code == 200


def test_envia_a_foto_principal(monkeypatch):
    _liga(monkeypatch)
    pedidos = []

    class Resposta:
        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

        def read(self):
            return b'{"ok": true}'

    monkeypatch.setattr(planilha.urllib.request, "urlopen", lambda p, timeout: pedidos.append(json.loads(p.data)) or Resposta())
    fotos = [foto_jpeg(10, tamanho=(640, 480)), foto_jpeg(11, tamanho=(320, 240))]
    analisador = Analisador(ClassificadorFalso(classificacao(foto_principal=2)), RegistroHashes())
    resultado = analisador.analisar(fotos, Categoria.BURACO, None, "f1")
    assert planilha.enviar({"id": "f1"}, fotos, resultado) is True
    import base64
    from PIL import Image
    import io
    enviada = Image.open(io.BytesIO(base64.b64decode(pedidos[0]["foto"]["base64"])))
    assert enviada.size == (320, 240), "vai a foto que a IA apontou como principal (a 2ª)"


# --- App publicado: tasks, confirmações e fotos pela planilha ---

def _liga_leitura(monkeypatch):
    _liga(monkeypatch)
    monkeypatch.setenv("AVISA_PLANILHA_LEITURA", "leitura")
    api._cache_tasks["lista"] = None


def test_tasks_so_aguardando_com_local(monkeypatch):
    _liga_leitura(monkeypatch)
    linhas = [
        {"id": "a1", "status": "aguardando", "lat": -23.6, "lon": -46.9, "categoria": "buraco", "confirmacoes": 3,
         "justificativa": "buraco fundo"},
        {"id": "a2", "status": "confirmado", "lat": -23.6, "lon": -46.9},
        {"id": "a3", "status": "aguardando", "lat": None, "lon": None},
    ]
    monkeypatch.setattr(planilha, "ler_relatos", lambda: linhas)
    corpo = TestClient(api.app).get("/tasks/aguardando").json()
    assert [r["id"] for r in corpo["relatos"]] == ["a1"]
    r = corpo["relatos"][0]
    assert (r["lng"], r["confirmacoes"], r["descricao"], r["fotoUrl"]) == (-46.9, 3, "buraco fundo", "/fotos/a1.jpg")


def test_tasks_sem_leitura_503(monkeypatch):
    monkeypatch.delenv("AVISA_PLANILHA_LEITURA", raising=False)
    assert TestClient(api.app).get("/tasks/aguardando").status_code == 503


def test_confirmar_grava_e_limpa_cache(monkeypatch):
    _liga_leitura(monkeypatch)
    monkeypatch.setattr(api, "CHAVE_LANCAMENTO", "")
    api._cache_tasks["lista"] = [{"id": "a1"}]
    chamadas = []
    monkeypatch.setattr(planilha, "confirmar", lambda i, n: chamadas.append((i, n)) or {"confirmacoes": 10, "status": "confirmado"})
    resp = TestClient(api.app).post("/relatos/a1/confirmacoes")
    assert resp.json() == {"id": "a1", "confirmacoes": 10, "status": "confirmado"}
    assert chamadas == [("a1", api.CONFIRMACOES_NECESSARIAS)]
    assert api._cache_tasks["lista"] is None


def test_confirmar_exige_chave_de_lancamento(monkeypatch):
    _liga_leitura(monkeypatch)
    monkeypatch.setattr(api, "CHAVE_LANCAMENTO", "certa")
    cliente = TestClient(api.app)
    assert cliente.post("/relatos/a1/confirmacoes").status_code == 401
    monkeypatch.setattr(planilha, "confirmar", lambda i, n: {"confirmacoes": 1, "status": "aguardando"})
    assert cliente.post("/relatos/a1/confirmacoes", headers={"X-Avisa-Chave": "certa"}).status_code == 200


def test_confirmar_relato_inexistente_404(monkeypatch):
    _liga_leitura(monkeypatch)
    monkeypatch.setattr(api, "CHAVE_LANCAMENTO", "")

    def falha(i, n):
        raise RuntimeError("relato não encontrado")

    monkeypatch.setattr(planilha, "confirmar", falha)
    assert TestClient(api.app).post("/relatos/zz/confirmacoes").status_code == 404


def test_foto_vem_do_drive_quando_disco_apagou(monkeypatch, tmp_path):
    _liga_leitura(monkeypatch)
    monkeypatch.setattr(api, "PASTA_FOTOS", tmp_path)
    monkeypatch.setattr(planilha, "ler_foto", lambda i: b"\xff\xd8jpeg" if i == "a1" else None)
    cliente = TestClient(api.app)
    resp = cliente.get("/fotos/a1.jpg")
    assert resp.status_code == 200 and resp.content == b"\xff\xd8jpeg"
    assert (tmp_path / "a1.jpg").is_file()  # guardou: a próxima não vai ao Google
    assert cliente.get("/fotos/b2.jpg").status_code == 404


def test_foto_sem_permissao_no_disco_entrega_mesmo_assim(monkeypatch, tmp_path):
    _liga_leitura(monkeypatch)
    bloqueada = tmp_path / "arquivo"
    bloqueada.write_text("não é pasta")  # mkdir falha com OSError, como no container sem permissão
    monkeypatch.setattr(api, "PASTA_FOTOS", bloqueada / "fotos")
    monkeypatch.setattr(planilha, "ler_foto", lambda i: b"\xff\xd8jpeg")
    resp = TestClient(api.app).get("/fotos/a1.jpg")
    assert resp.status_code == 200 and resp.content == b"\xff\xd8jpeg"
