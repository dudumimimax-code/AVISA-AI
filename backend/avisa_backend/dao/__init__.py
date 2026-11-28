"""DAO: o único lugar com SQL. Interfaces em base.py, versão SQLite nos outros arquivos."""

from .base import ReferenciaDAO, RelatoDAO, SessaoDAO, UsuarioDAO
from .referencia_dao import SQLiteReferenciaDAO
from .relato_dao import SQLiteRelatoDAO
from .sessao_dao import SQLiteSessaoDAO
from .usuario_dao import SQLiteUsuarioDAO

__all__ = [
    "UsuarioDAO", "SessaoDAO", "RelatoDAO", "ReferenciaDAO",
    "SQLiteUsuarioDAO", "SQLiteSessaoDAO", "SQLiteRelatoDAO", "SQLiteReferenciaDAO",
]
