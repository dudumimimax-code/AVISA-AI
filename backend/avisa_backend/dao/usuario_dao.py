import sqlite3

from ..models import Papel, Usuario
from .base import UsuarioDAO


class SQLiteUsuarioDAO(UsuarioDAO):
    def __init__(self, conexao: sqlite3.Connection):
        self.db = conexao

    def inserir(self, usuario: Usuario) -> Usuario:
        cursor = self.db.execute(
            "INSERT INTO usuario (nome, email, senha_hash, cpf_hmac, google_sub, papel) VALUES (?, ?, ?, ?, ?, ?)",
            (usuario.nome, usuario.email, usuario.senha_hash, usuario.cpf_hmac, usuario.google_sub, usuario.papel.value),
        )
        usuario.id = cursor.lastrowid
        return usuario

    def por_id(self, usuario_id: int) -> Usuario | None:
        return self._um("SELECT * FROM usuario WHERE id = ?", usuario_id)

    def por_email(self, email: str) -> Usuario | None:
        return self._um("SELECT * FROM usuario WHERE email = ?", email)

    def por_cpf(self, cpf_hmac: str) -> Usuario | None:
        return self._um("SELECT * FROM usuario WHERE cpf_hmac = ?", cpf_hmac)

    def definir_cpf(self, usuario_id: int, cpf_hmac: str) -> None:
        self.db.execute("UPDATE usuario SET cpf_hmac = ? WHERE id = ?", (cpf_hmac, usuario_id))

    def _um(self, sql: str, valor) -> Usuario | None:
        linha = self.db.execute(sql, (valor,)).fetchone()
        return Usuario(**{**dict(linha), "papel": Papel(linha["papel"])}) if linha else None
