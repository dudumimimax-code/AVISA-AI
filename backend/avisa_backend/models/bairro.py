from dataclasses import dataclass


@dataclass
class Bairro:
    nome: str
    lat: float
    lon: float


@dataclass
class ChuvaMensal:
    mes: str
    chuva_mm: int
    dias: int
    prevista: bool = False
