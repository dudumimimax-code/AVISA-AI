"""Checagens antifraude que não precisam de IA.

- Foto repetida: hash perceptual (dHash). Pega a mesma foto mesmo
  redimensionada, recomprimida ou com brilho levemente alterado.
- Local: compara o GPS gravado na foto com a localização enviada pelo app.
- Data: foto muito antiga não vale como relato novo.
- Sem EXIF: prints de tela e fotos baixadas da internet costumam não ter.
"""

import json
import math
import threading
from datetime import datetime
from pathlib import Path

from PIL import Image

from .imagem import Foto
from .schema import Antifraude

DISTANCIA_HAMMING_DUPLICADA = 6   # de 64 bits; 0 = idêntica
DISTANCIA_MAXIMA_M = 500          # GPS da foto x local informado
IDADE_MAXIMA_DIAS = 7


def dhash(imagem: Image.Image, tamanho: int = 8) -> str:
    cinza = imagem.convert("L").resize((tamanho + 1, tamanho), Image.Resampling.LANCZOS)
    px = list(cinza.get_flattened_data())
    bits = 0
    for linha in range(tamanho):
        for col in range(tamanho):
            esquerda = px[linha * (tamanho + 1) + col]
            direita = px[linha * (tamanho + 1) + col + 1]
            bits = (bits << 1) | (esquerda > direita)
    return f"{bits:016x}"


def hamming(a: str, b: str) -> int:
    return bin(int(a, 16) ^ int(b, 16)).count("1")


def distancia_m(a: tuple[float, float], b: tuple[float, float]) -> float:
    """Distância em metros entre dois pontos (lat, lon), fórmula de haversine."""
    r = 6_371_000
    lat1, lon1, lat2, lon2 = map(math.radians, (*a, *b))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))


class RegistroHashes:
    """Guarda o hash de cada foto aceita, num arquivo JSON simples."""

    def __init__(self, caminho: Path | None = None):
        self.caminho = caminho
        self._lock = threading.Lock()
        self._hashes: dict[str, str] = {}
        if caminho and caminho.exists():
            self._hashes = json.loads(caminho.read_text(encoding="utf-8"))

    def procurar(self, h: str) -> str | None:
        with self._lock:
            for id_relato, outro in self._hashes.items():
                if hamming(h, outro) <= DISTANCIA_HAMMING_DUPLICADA:
                    return id_relato
        return None

    def registrar(self, id_relato: str, h: str) -> None:
        with self._lock:
            self._hashes[id_relato] = h
            if self.caminho:
                self.caminho.parent.mkdir(parents=True, exist_ok=True)
                self.caminho.write_text(json.dumps(self._hashes, indent=2), encoding="utf-8")


def checar(
    foto: Foto,
    registro: RegistroHashes,
    local_informado: tuple[float, float] | None = None,
    agora: datetime | None = None,
) -> Antifraude:
    agora = agora or datetime.now()
    h = dhash(foto.imagem)
    alertas: list[str] = []

    duplicada = registro.procurar(h)
    if duplicada:
        alertas.append(f"foto igual à do relato {duplicada}")

    if not foto.tem_exif:
        alertas.append("foto sem metadados (pode ser print ou imagem da internet)")

    dist = None
    if foto.exif_gps and local_informado:
        dist = round(distancia_m(foto.exif_gps, local_informado))
        if dist > DISTANCIA_MAXIMA_M:
            alertas.append(f"foto tirada a {dist} m do local informado")

    if foto.exif_data and (agora - foto.exif_data).days > IDADE_MAXIMA_DIAS:
        alertas.append(f"foto de {foto.exif_data:%d/%m/%Y}, mais de {IDADE_MAXIMA_DIAS} dias atrás")

    return Antifraude(
        hash_imagem=h,
        duplicada_de=duplicada,
        tem_exif=foto.tem_exif,
        data_foto=foto.exif_data.isoformat() if foto.exif_data else None,
        distancia_m=dist,
        alertas=alertas,
    )
