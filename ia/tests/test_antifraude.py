import io
from datetime import datetime

from PIL import Image

from avisa_ia import antifraude, imagem
from conftest import COTIA, exif_com, foto_jpeg


def _recomprimir_menor(dados: bytes) -> bytes:
    img = Image.open(io.BytesIO(dados))
    img = img.resize((320, 240))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=60)
    return buf.getvalue()


def test_mesma_foto_redimensionada_e_detectada():
    a = imagem.abrir(foto_jpeg(1)).imagem
    b = imagem.abrir(_recomprimir_menor(foto_jpeg(1))).imagem
    assert antifraude.hamming(antifraude.dhash(a), antifraude.dhash(b)) <= antifraude.DISTANCIA_HAMMING_DUPLICADA


def test_fotos_diferentes_nao_sao_duplicadas():
    a = imagem.abrir(foto_jpeg(1)).imagem
    b = imagem.abrir(foto_jpeg(2)).imagem
    assert antifraude.hamming(antifraude.dhash(a), antifraude.dhash(b)) > antifraude.DISTANCIA_HAMMING_DUPLICADA


def test_registro_encontra_duplicada_e_persiste(tmp_path):
    arquivo = tmp_path / "hashes.json"
    reg = antifraude.RegistroHashes(arquivo)
    h = antifraude.dhash(imagem.abrir(foto_jpeg(3)).imagem)
    reg.registrar("r1", h)
    assert antifraude.RegistroHashes(arquivo).procurar(h) == "r1"


def test_gps_longe_do_local_informado(agora):
    longe = (COTIA[0] + 0.02, COTIA[1])  # ~2,2 km ao norte
    foto = imagem.abrir(foto_jpeg(4, exif=exif_com(data=agora, gps=longe)))
    r = antifraude.checar(foto, antifraude.RegistroHashes(), COTIA, agora)
    assert r.distancia_m and 2000 < r.distancia_m < 2500
    assert any("do local informado" in a for a in r.alertas)


def test_gps_perto_e_data_recente_sem_alertas(agora):
    foto = imagem.abrir(foto_jpeg(5, exif=exif_com(data=agora, gps=COTIA)))
    r = antifraude.checar(foto, antifraude.RegistroHashes(), COTIA, agora)
    assert r.distancia_m is not None and r.distancia_m < 5
    assert r.alertas == []


def test_foto_antiga_gera_alerta(agora):
    foto = imagem.abrir(foto_jpeg(6, exif=exif_com(data=datetime(2025, 1, 10, 9, 0))))
    r = antifraude.checar(foto, antifraude.RegistroHashes(), None, agora)
    assert any("dias atrás" in a for a in r.alertas)


def test_foto_sem_exif_gera_alerta(agora):
    buf = io.BytesIO()
    Image.new("RGB", (100, 100), "gray").save(buf, format="PNG")
    foto = imagem.abrir(buf.getvalue())
    r = antifraude.checar(foto, antifraude.RegistroHashes(), None, agora)
    assert not r.tem_exif
    assert any("sem metadados" in a for a in r.alertas)
