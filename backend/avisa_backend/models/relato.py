from dataclasses import dataclass
from enum import Enum


class Categoria(str, Enum):
    # Mesmos nomes da API da IA e da base do dashboard.
    BURACO = "buraco"
    DESCARTE_IRREGULAR = "descarte_irregular"
    ESGOTO = "esgoto"
    DESMATAMENTO = "desmatamento"


class Status(str, Enum):
    # Vocabulário do dashboard. A view do app traduz o que for diferente.
    AGUARDANDO = "aguardando"
    CONFIRMADO = "confirmado"
    EM_ATENDIMENTO = "em_atendimento"
    RESOLVIDO = "resolvido"
    REJEITADO = "rejeitado"


# O que a secretaria pode fazer: status atual -> próximos permitidos.
TRANSICOES = {
    Status.AGUARDANDO: {Status.REJEITADO},
    Status.CONFIRMADO: {Status.EM_ATENDIMENTO, Status.RESOLVIDO, Status.REJEITADO},
    Status.EM_ATENDIMENTO: {Status.RESOLVIDO},
    Status.RESOLVIDO: set(),
    Status.REJEITADO: set(),
}


@dataclass
class Relato:
    categoria: Categoria
    status: Status
    data: str
    id: int | None = None
    usuario_id: int | None = None
    protocolo: str | None = None
    nivel: int | None = None
    confianca: float | None = None
    validado_por: str | None = None
    confirmacoes: int = 0
    bairro: str | None = None
    lat: float | None = None
    lon: float | None = None
    motivo: str | None = None
    foto: str | None = None
    chuva_mm_7d: int | None = None
    resolvido_em: str | None = None
