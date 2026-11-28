"""Leitura e preparo das fotos: orientação, tamanho, EXIF."""

import base64
import io
from dataclasses import dataclass
from datetime import datetime

from PIL import ExifTags, Image, ImageOps

# Lado maior enviado ao modelo. Fotos de celular (4000 px) ficam bem menores,
# o que reduz custo e tempo sem perder o que importa para classificar.
LADO_MAXIMO = 1568


@dataclass
class Foto:
    imagem: Image.Image          # já com a orientação corrigida
    exif_data: datetime | None
    exif_gps: tuple[float, float] | None  # (lat, lon)
    tem_exif: bool


def abrir(dados: bytes) -> Foto:
    original = Image.open(io.BytesIO(dados))
    exif = original.getexif()
    imagem = ImageOps.exif_transpose(original).convert("RGB")
    return Foto(
        imagem=imagem,
        exif_data=_data_exif(exif),
        exif_gps=_gps_exif(exif),
        tem_exif=len(exif) > 0,
    )


def para_base64_jpeg(imagem: Image.Image) -> str:
    img = imagem.copy()
    img.thumbnail((LADO_MAXIMO, LADO_MAXIMO))
    buffer = io.BytesIO()
    img.save(buffer, format="JPEG", quality=85)
    return base64.standard_b64encode(buffer.getvalue()).decode("ascii")


def _data_exif(exif: Image.Exif) -> datetime | None:
    sub = exif.get_ifd(ExifTags.IFD.Exif)
    texto = sub.get(ExifTags.Base.DateTimeOriginal) or exif.get(ExifTags.Base.DateTime)
    if not texto:
        return None
    try:
        return datetime.strptime(str(texto).strip("\x00 "), "%Y:%m:%d %H:%M:%S")
    except ValueError:
        return None


def _gps_exif(exif: Image.Exif) -> tuple[float, float] | None:
    gps = exif.get_ifd(ExifTags.IFD.GPSInfo)
    try:
        lat = _graus(gps[ExifTags.GPS.GPSLatitude], gps[ExifTags.GPS.GPSLatitudeRef])
        lon = _graus(gps[ExifTags.GPS.GPSLongitude], gps[ExifTags.GPS.GPSLongitudeRef])
    except (KeyError, TypeError, ZeroDivisionError, ValueError):
        return None
    return lat, lon


def _graus(valor, ref) -> float:
    g, m, s = (float(v) for v in valor)
    decimal = g + m / 60 + s / 3600
    return -decimal if str(ref).upper() in ("S", "W") else decimal
