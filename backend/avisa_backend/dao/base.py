"""Contratos dos DAOs. Os services dependem destas interfaces, não do SQLite.

Nenhum DAO faz commit: quem abre a transação é o service (`with conexao:`),
para que várias gravações valham juntas ou nenhuma.
"""

from abc import ABC, abstractmethod
from datetime import datetime

from ..models import Bairro, ChuvaMensal, Relato, Status, Usuario


class UsuarioDAO(ABC):
    @abstractmethod
    def inserir(self, usuario: Usuario) -> Usuario: ...

    @abstractmethod
    def por_id(self, usuario_id: int) -> Usuario | None: ...

    @abstractmethod
    def por_email(self, email: str) -> Usuario | None: ...

    @abstractmethod
    def por_cpf(self, cpf_hmac: str) -> Usuario | None: ...

    @abstractmethod
    def definir_cpf(self, usuario_id: int, cpf_hmac: str) -> None: ...


class SessaoDAO(ABC):
    @abstractmethod
    def inserir(self, token_hash: str, usuario_id: int, expira_em: datetime) -> None: ...

    @abstractmethod
    def usuario_id(self, token_hash: str, agora: datetime) -> int | None:
        """Dono da sessão, ou None se o token não existe ou venceu."""


class RelatoDAO(ABC):
    @abstractmethod
    def inserir(self, relato: Relato) -> Relato: ...

    @abstractmethod
    def atualizar(self, relato: Relato) -> None: ...

    @abstractmethod
    def por_id(self, relato_id: int) -> Relato | None: ...

    @abstractmethod
    def listar(self) -> list[Relato]: ...

    @abstractmethod
    def listar_por_status(self, status: Status) -> list[Relato]: ...

    @abstractmethod
    def pendentes_para(self, usuario_id: int) -> list[Relato]:
        """Aguardando vizinhos, de outra pessoa e ainda não confirmados por este usuário."""

    @abstractmethod
    def contar_do_dia(self, usuario_id: int, data: str) -> int: ...

    @abstractmethod
    def registrar_confirmacao(self, relato_id: int, usuario_id: int, foto: str | None, data: str) -> bool:
        """Soma a confirmação. False se este usuário já tinha confirmado."""

    @abstractmethod
    def ja_confirmou(self, relato_id: int, usuario_id: int) -> bool: ...

    @abstractmethod
    def contar_pontos(self, usuario_id: int) -> int:
        """1 por relato não rejeitado + 1 por confirmação feita."""


class ReferenciaDAO(ABC):
    """Dados de apoio: bairros e chuva."""

    @abstractmethod
    def bairros(self) -> list[Bairro]: ...

    @abstractmethod
    def salvar_bairro(self, bairro: Bairro) -> None: ...

    @abstractmethod
    def chuvas(self) -> list[ChuvaMensal]: ...

    @abstractmethod
    def salvar_chuva(self, chuva: ChuvaMensal) -> None: ...
