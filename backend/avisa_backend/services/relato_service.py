"""Regras do lado do cidadão: enviar relato, tasks, confirmações e pontos."""

import sqlite3
import uuid
from datetime import date
from pathlib import Path

from ..config import Config
from ..dao import ReferenciaDAO, RelatoDAO
from ..erros import ErroNegocio
from ..models import Categoria, Relato, Status, Usuario
from .geo import bairro_mais_proximo, distancia_m
from .ia_client import ClienteIA

STATUS_DA_DECISAO = {
    "confirmado_ia": Status.CONFIRMADO,
    "precisa_vizinhos": Status.AGUARDANDO,
    "rejeitado": Status.REJEITADO,
}


class RelatoService:
    def __init__(
        self, conexao: sqlite3.Connection, relatos: RelatoDAO, referencias: ReferenciaDAO,
        ia: ClienteIA, config: Config,
    ):
        self.db, self.relatos, self.referencias, self.ia, self.config = conexao, relatos, referencias, ia, config

    def criar(
        self, usuario: Usuario, categoria: Categoria, fotos: list[bytes],
        lat: float | None, lng: float | None, lon: float | None,
    ) -> tuple[Relato, str]:
        """Devolve o relato salvo e a decisão da IA.

        `lng` é a posição para o mapa; `lon` só vem quando ela é precisa e vai para a IA.
        """
        self._exigir_cpf(usuario)
        hoje = date.today().isoformat()
        if self.relatos.contar_do_dia(usuario.id, hoje) >= self.config.relatos_por_dia:
            raise ErroNegocio(429, "Você atingiu o limite de relatos de hoje.")

        local = (lat, lon) if lat is not None and lon is not None else None
        analise = self.ia.analisar(fotos, categoria.value, local, uuid.uuid4().hex[:12])
        status = STATUS_DA_DECISAO[analise.decisao]
        if analise.categoria in {c.value for c in Categoria} and status == Status.CONFIRMADO:
            categoria = Categoria(analise.categoria)

        tem_local = lat is not None and lng is not None
        relato = Relato(
            categoria=categoria,
            status=status,
            data=hoje,
            usuario_id=usuario.id,
            nivel=analise.nivel,
            confianca=analise.confianca,
            validado_por="ia" if status == Status.CONFIRMADO else None,
            lat=lat if tem_local else None,
            lon=lng if tem_local else None,
            bairro=bairro_mais_proximo(lat, lng, self.referencias.bairros()) if tem_local else None,
            motivo=analise.motivo,
            foto=self._salvar_foto(fotos[0]) if status != Status.REJEITADO else None,
        )
        with self.db:
            self.relatos.inserir(relato)
            if status != Status.REJEITADO:
                relato.protocolo = f"COTIA-{hoje[:4]}-{relato.id:06d}"
                self.relatos.atualizar(relato)
        return relato, analise.decisao

    def tasks(self, usuario: Usuario, lat: float | None, lng: float | None) -> list[tuple[Relato, int | None]]:
        return self._perto(self.relatos.pendentes_para(usuario.id), lat, lng)

    def resolvidos(self, lat: float | None, lng: float | None) -> list[tuple[Relato, int | None]]:
        return self._perto(self.relatos.listar_por_status(Status.RESOLVIDO), lat, lng)

    def confirmar(self, usuario: Usuario, relato_id: int, foto: bytes) -> Relato:
        self._exigir_cpf(usuario)
        relato = self._buscar(relato_id)
        if relato.usuario_id == usuario.id:
            raise ErroNegocio(403, "Você não pode confirmar o próprio relato.")
        if relato.status != Status.AGUARDANDO:
            raise ErroNegocio(409, "Este relato não está mais aguardando confirmação.")
        if self.relatos.ja_confirmou(relato_id, usuario.id):
            raise ErroNegocio(409, "Você já confirmou este relato.")

        # A foto do vizinho passa pelo mesmo antifraude. Local: o do relato.
        local = (relato.lat, relato.lon) if relato.lat is not None else None
        analise = self.ia.analisar([foto], relato.categoria.value, local, uuid.uuid4().hex[:12])
        if analise.decisao == "rejeitado":
            raise ErroNegocio(422, analise.motivo)

        caminho = self._salvar_foto(foto)
        with self.db:
            if not self.relatos.registrar_confirmacao(relato_id, usuario.id, caminho, date.today().isoformat()):
                raise ErroNegocio(409, "Você já confirmou este relato.")
            relato = self._buscar(relato_id)  # relê já com a soma
            if relato.confirmacoes >= self.config.confirmacoes_necessarias and relato.status == Status.AGUARDANDO:
                relato.status = Status.CONFIRMADO
                relato.validado_por = "vizinhos"
                relato.nivel = relato.nivel or analise.nivel
                self.relatos.atualizar(relato)
        return relato

    def pontos(self, usuario: Usuario) -> int:
        return self.relatos.contar_pontos(usuario.id)

    def _buscar(self, relato_id: int) -> Relato:
        relato = self.relatos.por_id(relato_id)
        if not relato:
            raise ErroNegocio(404, "Relato não encontrado.")
        return relato

    def _exigir_cpf(self, usuario: Usuario) -> None:
        if not usuario.cpf_cadastrado:
            raise ErroNegocio(403, "Complete seu cadastro com o CPF para continuar.")

    def _perto(self, relatos: list[Relato], lat: float | None, lng: float | None) -> list[tuple[Relato, int | None]]:
        if lat is None or lng is None:
            return [(r, None) for r in relatos]
        com_distancia = [
            (r, round(distancia_m((lat, lng), (r.lat, r.lon)))) for r in relatos if r.lat is not None
        ]
        perto = [item for item in com_distancia if item[1] <= self.config.raio_tasks_m]
        return sorted(perto, key=lambda item: item[1])

    def _salvar_foto(self, conteudo: bytes) -> str:
        pasta: Path = self.config.pasta_fotos
        pasta.mkdir(parents=True, exist_ok=True)
        caminho = pasta / f"{uuid.uuid4().hex}.jpg"
        caminho.write_bytes(conteudo)
        return str(caminho)
