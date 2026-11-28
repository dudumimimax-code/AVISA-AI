import io
import random
from datetime import datetime

import pytest
from PIL import ExifTags, Image

from avisa_ia.schema import Categoria, ClassificacaoIA, Nivel, Veracidade


def foto_jpeg(semente: int = 1, tamanho=(640, 480), exif: Image.Exif | None = None) -> bytes:
    """Imagem com manchas aleatórias, diferente para cada semente."""
    rnd = random.Random(semente)
    img = Image.new("RGB", tamanho, (rnd.randrange(256), rnd.randrange(256), rnd.randrange(256)))
    px = img.load()
    for _ in range(40):
        x0, y0 = rnd.randrange(tamanho[0]), rnd.randrange(tamanho[1])
        cor = (rnd.randrange(256), rnd.randrange(256), rnd.randrange(256))
        for x in range(x0, min(x0 + 80, tamanho[0])):
            for y in range(y0, min(y0 + 60, tamanho[1])):
                px[x, y] = cor
    buf = io.BytesIO()
    img.save(buf, format="JPEG", exif=exif if exif is not None else _exif_basico())
    return buf.getvalue()


def _exif_basico() -> Image.Exif:
    exif = Image.Exif()
    exif[ExifTags.Base.Make] = "Teste"
    return exif


def exif_com(data: datetime | None = None, gps: tuple[float, float] | None = None) -> Image.Exif:
    exif = _exif_basico()
    if data:
        exif[ExifTags.Base.DateTime] = data.strftime("%Y:%m:%d %H:%M:%S")
    if gps:
        def dms(v):
            v = abs(v)
            g = int(v)
            m = int((v - g) * 60)
            s = round(((v - g) * 60 - m) * 60, 4)
            return (g, m, s)
        exif[ExifTags.IFD.GPSInfo] = {
            ExifTags.GPS.GPSLatitudeRef: "S" if gps[0] < 0 else "N",
            ExifTags.GPS.GPSLatitude: dms(gps[0]),
            ExifTags.GPS.GPSLongitudeRef: "W" if gps[1] < 0 else "E",
            ExifTags.GPS.GPSLongitude: dms(gps[1]),
        }
    return exif


class ClassificadorFalso:
    """Substitui o Claude nos testes: devolve o que for configurado."""

    def __init__(self, resposta: ClassificacaoIA | Exception | None = None):
        self.resposta = resposta or classificacao()
        self.chamadas = 0
        self.ultimas_imagens: list[str] = []

    def classificar(self, imagens_b64, categoria_informada):
        self.chamadas += 1
        self.ultimas_imagens = [imagens_b64] if isinstance(imagens_b64, str) else list(imagens_b64)
        if isinstance(self.resposta, Exception):
            raise self.resposta
        return self.resposta


def classificacao(**campos) -> ClassificacaoIA:
    base = dict(
        categoria=Categoria.BURACO, categoria_confere=True, veracidade=Veracidade.REAL,
        confianca=0.92, nivel=Nivel.II, justificativa="Buraco na rua.", sinais_de_fraude=[],
    )
    base.update(campos)
    return ClassificacaoIA(**base)


COTIA = (-23.6038, -46.9190)


@pytest.fixture
def agora():
    return datetime(2026, 11, 28, 15, 0)
