"""Relatos com 2 a 5 fotos do mesmo problema."""

import json
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient

from avisa_ia import antifraude, api, imagem
from avisa_ia.antifraude import RegistroHashes
from avisa_ia.classificador import ClassificadorClaude, conteudo_da_mensagem
from avisa_ia.pipeline import Analisador
from avisa_ia.schema import Categoria, Decisao, Veracidade
from conftest import COTIA, ClassificadorFalso, classificacao, exif_com, foto_jpeg
from test_pipeline import _ClienteFalso, _resposta

PERTO = (COTIA[0] + 0.0001, COTIA[1])   # ~11 m
LONGE = (COTIA[0] + 0.002, COTIA[1])    # ~220 m


def conjunto(agora, sementes=(30, 31, 32), gps=COTIA, minutos=(0, 1, 2)):
    return [foto_jpeg(s, exif=exif_com(data=agora + timedelta(minutes=m), gps=gps)) for s, m in zip(sementes, minutos)]


def abrir(lista):
    return [imagem.abrir(b) for b in lista]


# --- antifraude do conjunto ---

def test_conjunto_coerente_sem_alertas(agora):
    r = antifraude.checar_conjunto(abrir(conjunto(agora)), RegistroHashes(), COTIA, agora)
    assert r.alertas == []
    assert len(r.hashes) == 3 and r.hash_imagem == r.hashes[0]
    assert r.tem_exif


def test_fotos_espalhadas_geram_alerta(agora):
    fotos = [
        foto_jpeg(33, exif=exif_com(data=agora, gps=COTIA)),
        foto_jpeg(34, exif=exif_com(data=agora, gps=LONGE)),
    ]
    r = antifraude.checar_conjunto(abrir(fotos), RegistroHashes(), None, agora)
    assert any("m umas das outras" in a for a in r.alertas)


def test_fotos_com_intervalo_grande_geram_alerta(agora):
    r = antifraude.checar_conjunto(abrir(conjunto(agora, minutos=(0, 5, 90))), RegistroHashes(), None, agora)
    assert any("90 min de diferença" in a for a in r.alertas)


def test_copia_dentro_do_relato_gera_alerta(agora):
    a = foto_jpeg(35, exif=exif_com(data=agora))
    r = antifraude.checar_conjunto(abrir([a, foto_jpeg(36, exif=exif_com(data=agora)), a]), RegistroHashes(), None, agora)
    assert "foto 3 é cópia da foto 1" in r.alertas


def test_alerta_diz_qual_foto_esta_sem_metadados(agora):
    fotos = [foto_jpeg(37, exif=exif_com(data=agora)), foto_jpeg(38, exif=exif_com(data=agora))]
    import io
    from PIL import Image
    buf = io.BytesIO()
    Image.new("RGB", (100, 100), "gray").save(buf, format="PNG")
    r = antifraude.checar_conjunto(abrir([*fotos, buf.getvalue()]), RegistroHashes(), None, agora)
    assert not r.tem_exif
    assert any(a.startswith("foto 3 sem metadados") for a in r.alertas)


def test_registro_le_formato_antigo_e_acha_qualquer_foto(tmp_path):
    arquivo = tmp_path / "hashes.json"
    h1 = antifraude.dhash(imagem.abrir(foto_jpeg(39)).imagem)
    h2 = antifraude.dhash(imagem.abrir(foto_jpeg(40)).imagem)
    arquivo.write_text(json.dumps({"antigo": h1}), encoding="utf-8")
    reg = RegistroHashes(arquivo)
    assert reg.procurar(h1) == "antigo"
    reg.registrar("novo", ["0" * 16, h2])
    assert RegistroHashes(arquivo).procurar(h2) == "novo"


# --- pipeline ---

def test_varias_fotos_confirmam_e_ia_recebe_todas(agora):
    falso = ClassificadorFalso(classificacao(foto_principal=2))
    r = Analisador(falso, RegistroHashes()).analisar(conjunto(agora), Categoria.BURACO, COTIA, agora=agora)
    assert r.decisao == Decisao.CONFIRMADO_IA
    assert r.num_fotos == 3 and r.ia.foto_principal == 2
    assert len(falso.ultimas_imagens) == 3


def test_foto_repetida_de_outro_relato_em_qualquer_posicao(agora):
    a = Analisador(ClassificadorFalso(), RegistroHashes())
    fotos = conjunto(agora)
    assert a.analisar(fotos, Categoria.BURACO, id_relato="r1", agora=agora).decisao == Decisao.CONFIRMADO_IA
    novo = [foto_jpeg(41, exif=exif_com(data=agora)), fotos[2]]
    r = a.analisar(novo, Categoria.BURACO, agora=agora)
    assert r.decisao == Decisao.REJEITADO and "r1" in r.motivo


def test_fotos_de_lugares_diferentes_rejeitadas(agora):
    falso = ClassificadorFalso(classificacao(fotos_mesmo_local=False, confianca=0.9))
    r = Analisador(falso, RegistroHashes()).analisar(conjunto(agora), Categoria.BURACO, agora=agora)
    assert r.decisao == Decisao.REJEITADO and "diferentes" in r.motivo


def test_uma_foto_falsa_no_meio_vai_para_vizinhos(agora):
    falso = ClassificadorFalso(classificacao(veracidade=Veracidade.SUSPEITA, fotos_falsas=[3]))
    r = Analisador(falso, RegistroHashes()).analisar(conjunto(agora), Categoria.BURACO, COTIA, agora=agora)
    assert r.decisao == Decisao.PRECISA_VIZINHOS
    assert "foto(s) 3" in r.motivo


def test_indices_invalidos_da_ia_sao_corrigidos(agora):
    falso = ClassificadorFalso(classificacao(foto_principal=9, fotos_falsas=[0, 2, 7]))
    r = Analisador(falso, RegistroHashes()).analisar(conjunto(agora), Categoria.BURACO, agora=agora)
    assert r.ia.foto_principal == 1
    assert r.ia.fotos_falsas == [2]


def test_mais_de_cinco_fotos_e_erro(agora):
    a = Analisador(ClassificadorFalso(), RegistroHashes())
    with pytest.raises(ValueError):
        a.analisar([foto_jpeg(50 + i) for i in range(6)], Categoria.BURACO, agora=agora)


# --- mensagem enviada ao Claude ---

def test_mensagem_numera_as_fotos():
    conteudo = conteudo_da_mensagem(["A", "B", "C"], Categoria.ESGOTO)
    assert [c["type"] for c in conteudo] == ["text", "image", "text", "image", "text", "image", "text"]
    assert conteudo[0]["text"] == "Foto 1 de 3:"
    assert "Total de fotos: 3" in conteudo[-1]["text"]


def test_mensagem_com_uma_foto_comeca_pela_imagem():
    conteudo = conteudo_da_mensagem("A", Categoria.ESGOTO)
    assert [c["type"] for c in conteudo] == ["image", "text"]


def test_claude_le_campos_de_varias_fotos():
    texto = (
        '{"categoria":"buraco","categoria_confere":true,"veracidade":"real","confianca":0.9,'
        '"nivel":"III","justificativa":"Cratera.","sinais_de_fraude":[],'
        '"fotos_mesmo_local":true,"foto_principal":2,"fotos_falsas":[]}'
    )
    cliente = _ClienteFalso(_resposta(texto))
    r = ClassificadorClaude(client=cliente).classificar(["A", "B"], Categoria.BURACO)
    assert r.foto_principal == 2
    imagens = [c for c in cliente.kwargs["messages"][0]["content"] if c["type"] == "image"]
    assert len(imagens) == 2


# --- API ---

def test_api_aceita_varias_fotos(monkeypatch, agora):
    monkeypatch.setattr(api, "_analisador", Analisador(ClassificadorFalso(), RegistroHashes()))
    fotos = conjunto(agora.now(), sementes=(60, 61, 62))
    resp = TestClient(api.app).post(
        "/analisar",
        files=[("fotos", (f"f{i}.jpg", b, "image/jpeg")) for i, b in enumerate(fotos)],
        data={"categoria": "buraco", "lat": str(COTIA[0]), "lon": str(COTIA[1])},
    )
    assert resp.status_code == 200, resp.text
    assert resp.json()["num_fotos"] == 3


def test_api_recusa_mais_de_cinco(monkeypatch):
    monkeypatch.setattr(api, "_analisador", Analisador(ClassificadorFalso(), RegistroHashes()))
    resp = TestClient(api.app).post(
        "/analisar",
        files=[("fotos", (f"f{i}.jpg", foto_jpeg(70 + i), "image/jpeg")) for i in range(6)],
        data={"categoria": "buraco"},
    )
    assert resp.status_code == 400


def test_api_sem_foto(monkeypatch):
    monkeypatch.setattr(api, "_analisador", Analisador(ClassificadorFalso(), RegistroHashes()))
    resp = TestClient(api.app).post("/analisar", data={"categoria": "buraco"})
    assert resp.status_code == 400
