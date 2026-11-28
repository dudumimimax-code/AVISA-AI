from types import SimpleNamespace

import anthropic
import httpx
import pytest
from fastapi.testclient import TestClient

from avisa_ia import api
from avisa_ia.antifraude import RegistroHashes
from avisa_ia.classificador import ClassificadorClaude, ErroIA
from avisa_ia.pipeline import Analisador
from avisa_ia.schema import Categoria, Decisao, Veracidade
from conftest import COTIA, ClassificadorFalso, classificacao, exif_com, foto_jpeg


def analisador(resposta=None):
    falso = ClassificadorFalso(resposta)
    return Analisador(falso, RegistroHashes()), falso


def test_ia_confiante_confirma(agora):
    a, _ = analisador()
    r = a.analisar(foto_jpeg(10, exif=exif_com(data=agora, gps=COTIA)), Categoria.BURACO, COTIA, agora=agora)
    assert r.decisao == Decisao.CONFIRMADO_IA
    assert r.ia.nivel.value == "II"


def test_confianca_baixa_vai_para_vizinhos(agora):
    a, _ = analisador(classificacao(confianca=0.55))
    r = a.analisar(foto_jpeg(11, exif=exif_com(data=agora)), Categoria.BURACO, agora=agora)
    assert r.decisao == Decisao.PRECISA_VIZINHOS
    assert "55%" in r.motivo


def test_categoria_diferente_vai_para_vizinhos(agora):
    a, _ = analisador(classificacao(categoria=Categoria.ESGOTO, categoria_confere=False))
    r = a.analisar(foto_jpeg(12, exif=exif_com(data=agora)), Categoria.BURACO, agora=agora)
    assert r.decisao == Decisao.PRECISA_VIZINHOS
    assert "esgoto" in r.motivo


def test_foto_falsa_e_rejeitada(agora):
    a, _ = analisador(classificacao(veracidade=Veracidade.FALSA, confianca=0.9))
    r = a.analisar(foto_jpeg(13), Categoria.BURACO, agora=agora)
    assert r.decisao == Decisao.REJEITADO


def test_fora_do_tema_e_rejeitada(agora):
    a, _ = analisador(classificacao(categoria=Categoria.OUTRO, categoria_confere=False, confianca=0.95))
    r = a.analisar(foto_jpeg(14), Categoria.ESGOTO, agora=agora)
    assert r.decisao == Decisao.REJEITADO


def test_foto_repetida_rejeitada_sem_chamar_ia(agora):
    a, falso = analisador()
    foto = foto_jpeg(15, exif=exif_com(data=agora))
    assert a.analisar(foto, Categoria.BURACO, id_relato="r1", agora=agora).decisao == Decisao.CONFIRMADO_IA
    r = a.analisar(foto, Categoria.BURACO, agora=agora)
    assert r.decisao == Decisao.REJEITADO and "r1" in r.motivo
    assert falso.chamadas == 1


def test_ia_fora_do_ar_manda_para_vizinhos(agora):
    a, _ = analisador(ErroIA("sem conexão com a API do Claude"))
    r = a.analisar(foto_jpeg(16), Categoria.BURACO, agora=agora)
    assert r.decisao == Decisao.PRECISA_VIZINHOS
    assert r.erro_ia == "sem conexão com a API do Claude"


# --- ClassificadorClaude com cliente falso (sem chamar a API de verdade) ---

class _ClienteFalso:
    def __init__(self, resposta=None, erro=None):
        self.kwargs = None

        def create(**kwargs):
            self.kwargs = kwargs
            if erro:
                raise erro
            return resposta

        self.beta = SimpleNamespace(messages=SimpleNamespace(create=create))


def _resposta(texto, stop="end_turn"):
    return SimpleNamespace(stop_reason=stop, content=[SimpleNamespace(type="text", text=texto)])


JSON_OK = (
    '{"categoria":"descarte_irregular","categoria_confere":true,"veracidade":"real",'
    '"confianca":1.3,"nivel":"III","justificativa":"Entulho na calçada.","sinais_de_fraude":[]}'
)


def test_claude_resposta_valida_e_requisicao_correta():
    cliente = _ClienteFalso(_resposta(JSON_OK))
    r = ClassificadorClaude(client=cliente).classificar("AAAA", Categoria.DESCARTE_IRREGULAR)
    assert r.categoria == Categoria.DESCARTE_IRREGULAR and r.confianca == 1.0
    k = cliente.kwargs
    assert k["model"] == "claude-opus-5-5"
    assert k["fallbacks"] == "default"
    assert k["output_config"]["format"]["type"] == "json_schema"
    assert k["messages"][0]["content"][0]["type"] == "image"


def test_claude_recusa_vira_erro():
    cliente = _ClienteFalso(_resposta("", stop="refusal"))
    with pytest.raises(ErroIA, match="recusou"):
        ClassificadorClaude(client=cliente).classificar("AAAA", Categoria.BURACO)


def test_claude_json_invalido_vira_erro():
    cliente = _ClienteFalso(_resposta('{"categoria":"vulcao"}'))
    with pytest.raises(ErroIA, match="formato"):
        ClassificadorClaude(client=cliente).classificar("AAAA", Categoria.BURACO)


def test_claude_sem_chave_vira_erro(monkeypatch, tmp_path):
    for var in ("ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_PROFILE", "ANTHROPIC_CONFIG_DIR"):
        monkeypatch.delenv(var, raising=False)
    # Pasta de usuário vazia, para o teste não achar o login da CLI `ant` deste PC.
    for var in ("APPDATA", "XDG_CONFIG_HOME", "HOME", "USERPROFILE"):
        monkeypatch.setenv(var, str(tmp_path))
    cliente = anthropic.Anthropic(api_key=None, auth_token=None, max_retries=0)
    cliente.api_key = None
    cliente.auth_token = None
    with pytest.raises(ErroIA, match="não configurada"):
        ClassificadorClaude(client=cliente).classificar("AAAA", Categoria.BURACO)


def test_claude_sem_rede_vira_erro():
    erro = anthropic.APIConnectionError(request=httpx.Request("POST", "https://api.anthropic.com"))
    with pytest.raises(ErroIA, match="conexão"):
        ClassificadorClaude(client=_ClienteFalso(erro=erro)).classificar("AAAA", Categoria.BURACO)


# --- API HTTP ---

def test_api_analisar(monkeypatch, agora):
    monkeypatch.setattr(api, "_analisador", Analisador(ClassificadorFalso(), RegistroHashes()))
    cliente = TestClient(api.app)
    resp = cliente.post(
        "/analisar",
        files={"foto": ("foto.jpg", foto_jpeg(20, exif=exif_com(data=agora.now())), "image/jpeg")},
        data={"categoria": "buraco", "lat": str(COTIA[0]), "lon": str(COTIA[1])},
    )
    assert resp.status_code == 200, resp.text
    assert resp.json()["decisao"] == "confirmado_ia"


def test_api_rejeita_arquivo_que_nao_e_imagem(monkeypatch):
    monkeypatch.setattr(api, "_analisador", Analisador(ClassificadorFalso(), RegistroHashes()))
    resp = TestClient(api.app).post(
        "/analisar", files={"foto": ("x.txt", b"nao sou imagem", "text/plain")}, data={"categoria": "buraco"},
    )
    assert resp.status_code == 400


def test_api_categoria_invalida(monkeypatch):
    monkeypatch.setattr(api, "_analisador", Analisador(ClassificadorFalso(), RegistroHashes()))
    resp = TestClient(api.app).post(
        "/analisar", files={"foto": ("f.jpg", foto_jpeg(21), "image/jpeg")}, data={"categoria": "vulcao"},
    )
    assert resp.status_code == 422
