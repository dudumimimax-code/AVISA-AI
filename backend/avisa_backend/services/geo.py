import math

from ..models import Bairro


def distancia_m(a: tuple[float, float], b: tuple[float, float]) -> float:
    """Distância em metros entre dois pontos (lat, lon), fórmula de haversine."""
    lat1, lon1, lat2, lon2 = map(math.radians, (*a, *b))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 2 * 6_371_000 * math.asin(math.sqrt(h))


def bairro_mais_proximo(lat: float, lon: float, bairros: list[Bairro]) -> str | None:
    if not bairros:
        return None
    return min(bairros, key=lambda b: distancia_m((lat, lon), (b.lat, b.lon))).nome
