"""Único lugar das configurações. Tudo pode ser trocado por variável de ambiente."""

import os
import secrets
from dataclasses import dataclass, field
from pathlib import Path

DADOS_LOCAIS = Path(__file__).parent.parent / "dados_locais"  # fora do Git


def _env(nome: str, padrao: str) -> str:
    return os.environ.get(nome, padrao)


@dataclass(frozen=True)
class Config:
    banco: Path = field(default_factory=lambda: Path(_env("AVISA_BANCO", str(DADOS_LOCAIS / "avisa.db"))))
    pasta_fotos: Path = field(default_factory=lambda: Path(_env("AVISA_FOTOS", str(DADOS_LOCAIS / "fotos"))))
    url_ia: str = field(default_factory=lambda: _env("AVISA_URL_IA", "http://localhost:8000"))
    # Segredo do HMAC do CPF. Sem a variável, vale um segredo aleatório por execução:
    # serve para testar, mas a checagem de CPF repetido se perde ao reiniciar.
    segredo: str = field(default_factory=lambda: os.environ.get("AVISA_SEGREDO") or secrets.token_hex(32))
    origens: tuple[str, ...] = field(
        default_factory=lambda: tuple(_env("AVISA_ORIGENS", "http://localhost:5173,http://localhost:5180").split(","))
    )
    dias_sessao: int = 7
    confirmacoes_necessarias: int = 3
    pontos_meta: int = 5
    relatos_por_dia: int = 10
    raio_tasks_m: int = 3000
