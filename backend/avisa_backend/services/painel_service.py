"""Regras do lado da secretaria (dashboard)."""

import sqlite3
from datetime import date

from ..dao import ReferenciaDAO, RelatoDAO
from ..erros import ErroNegocio
from ..models import Bairro, ChuvaMensal, Relato, Status
from ..models.relato import TRANSICOES


class PainelService:
    def __init__(self, conexao: sqlite3.Connection, relatos: RelatoDAO, referencias: ReferenciaDAO):
        self.db, self.relatos, self.referencias = conexao, relatos, referencias

    def base(self) -> tuple[list[Relato], list[Bairro], list[ChuvaMensal]]:
        """Tudo que o painel precisa. Indicadores, previsão e insights continuam no analise.js."""
        # O mapa precisa de posição: relato sem localização fica de fora.
        relatos = [r for r in self.relatos.listar() if r.bairro]
        return relatos, self.referencias.bairros(), self.referencias.chuvas()

    def mudar_status(self, relato_id: int, novo: Status) -> Relato:
        relato = self.relatos.por_id(relato_id)
        if not relato:
            raise ErroNegocio(404, "Relato não encontrado.")
        if novo not in TRANSICOES[relato.status]:
            raise ErroNegocio(409, f"Um relato '{relato.status.value}' não pode passar para '{novo.value}'.")
        relato.status = novo
        if novo == Status.RESOLVIDO:
            relato.resolvido_em = date.today().isoformat()
        with self.db:
            self.relatos.atualizar(relato)
        return relato
