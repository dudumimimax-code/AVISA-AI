import sqlite3
from datetime import datetime

from .base import SessaoDAO


class SQLiteSessaoDAO(SessaoDAO):
    def __init__(self, conexao: sqlite3.Connection):
        self.db = conexao

    def inserir(self, token_hash: str, usuario_id: int, expira_em: datetime) -> None:
        self.db.execute(
            "INSERT INTO sessao (token_hash, usuario_id, expira_em) VALUES (?, ?, ?)",
            (token_hash, usuario_id, expira_em.isoformat()),
        )

    def usuario_id(self, token_hash: str, agora: datetime) -> int | None:
        linha = self.db.execute(
            "SELECT usuario_id FROM sessao WHERE token_hash = ? AND expira_em > ?",
            (token_hash, agora.isoformat()),
        ).fetchone()
        return linha["usuario_id"] if linha else None
