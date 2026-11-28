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
