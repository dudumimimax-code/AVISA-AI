"""Checagens antifraude que não precisam de IA.

- Foto repetida: hash perceptual (dHash). Pega a mesma foto mesmo
  redimensionada, recomprimida ou com brilho levemente alterado.
- Local: compara o GPS gravado na foto com a localização enviada pelo app.
- Data: foto muito antiga não vale como relato novo.
- Sem EXIF: prints de tela e fotos baixadas da internet costumam não ter.
- Conjunto (relato com 2 a 5 fotos): fotos de verdade do mesmo problema são
  tiradas com poucos minutos e poucos metros de diferença, e não são cópias
  umas das outras.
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
ESPALHAMENTO_MAXIMO_M = 50        # entre as fotos do mesmo relato
INTERVALO_MAXIMO_MIN = 15         # entre a primeira e a última foto do relato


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
    """Guarda os hashes das fotos de cada relato aceito, num arquivo JSON simples."""

    def __init__(self, caminho: Path | None = None):
        self.caminho = caminho
        self._lock = threading.Lock()
        self._hashes: dict[str, list[str]] = {}
        if caminho and caminho.exists():
            dados = json.loads(caminho.read_text(encoding="utf-8"))
            # Arquivos antigos guardavam um hash (texto) por relato.
            self._hashes = {k: [v] if isinstance(v, str) else list(v) for k, v in dados.items()}

    def procurar(self, h: str) -> str | None:
        with self._lock:
            for id_relato, hashes in self._hashes.items():
                if any(hamming(h, outro) <= DISTANCIA_HAMMING_DUPLICADA for outro in hashes):
                    return id_relato
        return None

    def registrar(self, id_relato: str, hashes: str | list[str]) -> None:
        with self._lock:
            self._hashes[id_relato] = [hashes] if isinstance(hashes, str) else list(hashes)
            if self.caminho:
                self.caminho.parent.mkdir(parents=True, exist_ok=True)
                self.caminho.write_text(json.dumps(self._hashes, indent=2), encoding="utf-8")


def checar(
    foto: Foto,
    registro: RegistroHashes,
    local_informado: tuple[float, float] | None = None,
    agora: datetime | None = None,
) -> Antifraude:
    """Checa uma foto só (atalho para checar_conjunto com uma foto)."""
    return checar_conjunto([foto], registro, local_informado, agora)


def _numeros(indices: list[int]) -> str:
    """[1, 3] -> 'fotos 2 e 4'; [0] -> 'foto 1'."""
    nums = [str(i + 1) for i in indices]
    if len(nums) == 1:
        return f"foto {nums[0]}"
    return f"fotos {', '.join(nums[:-1])} e {nums[-1]}"


def checar_conjunto(
    fotos: list[Foto],
    registro: RegistroHashes,
    local_informado: tuple[float, float] | None = None,
    agora: datetime | None = None,
) -> Antifraude:
    if not fotos:
        raise ValueError("o relato precisa de pelo menos uma foto")
    agora = agora or datetime.now()
    varias = len(fotos) > 1
    hashes = [dhash(f.imagem) for f in fotos]
    alertas: list[str] = []

    # Repetida de outro relato: basta uma foto para derrubar o relato.
    duplicada = None
    for i, h in enumerate(hashes):
        duplicada = registro.procurar(h)
        if duplicada:
            quem = f"{_numeros([i])} igual" if varias else "foto igual"
            alertas.append(f"{quem} à do relato {duplicada}")
            break

    # Cópias dentro do próprio relato (a mesma foto mandada duas vezes).
    for i in range(1, len(hashes)):
        for j in range(i):
            if hamming(hashes[i], hashes[j]) <= DISTANCIA_HAMMING_DUPLICADA:
                alertas.append(f"foto {i + 1} é cópia da foto {j + 1}")
                break

    sem_exif = [i for i, f in enumerate(fotos) if not f.tem_exif]
    if sem_exif:
        quem = _numeros(sem_exif) if varias else "foto"
        alertas.append(f"{quem} sem metadados (pode ser print ou imagem da internet)")

    dist = None
    if local_informado:
        distancias = [(i, round(distancia_m(f.exif_gps, local_informado))) for i, f in enumerate(fotos) if f.exif_gps]
        if distancias:
            dist = max(d for _, d in distancias)
            longe = [i for i, d in distancias if d > DISTANCIA_MAXIMA_M]
            if longe:
                quem = f"{_numeros(longe)} tirada(s)" if varias else "foto tirada"
                alertas.append(f"{quem} a {dist} m do local informado")

    gps = [f.exif_gps for f in fotos if f.exif_gps]
    if len(gps) > 1:
        espalhamento = max(distancia_m(a, b) for a in gps for b in gps)
        if espalhamento > ESPALHAMENTO_MAXIMO_M:
            alertas.append(f"fotos do relato tiradas a {round(espalhamento)} m umas das outras")

    datas = [f.exif_data for f in fotos if f.exif_data]
    if len(datas) > 1:
        intervalo = (max(datas) - min(datas)).total_seconds() / 60
        if intervalo > INTERVALO_MAXIMO_MIN:
            alertas.append(f"fotos do relato tiradas com {round(intervalo)} min de diferença")

    antigas = [i for i, f in enumerate(fotos) if f.exif_data and (agora - f.exif_data).days > IDADE_MAXIMA_DIAS]
    if antigas:
        mais_velha = min(fotos[i].exif_data for i in antigas)
        quem = _numeros(antigas) if varias else "foto"
        alertas.append(f"{quem} de {mais_velha:%d/%m/%Y}, mais de {IDADE_MAXIMA_DIAS} dias atrás")

    primeira = fotos[0]
    return Antifraude(
        hash_imagem=hashes[0],
        hashes=hashes,
        duplicada_de=duplicada,
        tem_exif=not sem_exif,
        data_foto=primeira.exif_data.isoformat() if primeira.exif_data else None,
        distancia_m=dist,
        alertas=alertas,
    )
