"""O relato é de Cotia? Confere o ponto com o limite oficial do município (IBGE).

O arquivo cotia_limite.geojson é cópia de dados/limite/ (fica aqui para entrar no Docker da IA).
"""

import json
from functools import lru_cache
from pathlib import Path

NOME = "Cotia"


@lru_cache(maxsize=1)
def _anel() -> list[tuple[float, float]]:
    dados = json.loads((Path(__file__).parent / "cotia_limite.geojson").read_text(encoding="utf-8"))
    return [(lon, lat) for lon, lat in dados["features"][0]["geometry"]["coordinates"][0]]


def dentro(lat: float, lon: float) -> bool:
    """Regra do raio: conta quantas bordas do polígono uma linha a partir do ponto cruza."""
    anel = _anel()
    sim = False
    j = len(anel) - 1
    for i in range(len(anel)):
        x1, y1 = anel[i]
        x2, y2 = anel[j]
        if (y1 > lat) != (y2 > lat) and lon < (x2 - x1) * (lat - y1) / (y2 - y1) + x1:
            sim = not sim
        j = i
    return sim
