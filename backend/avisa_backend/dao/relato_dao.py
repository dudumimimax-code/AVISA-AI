import sqlite3
from dataclasses import asdict, fields

from ..models import Categoria, Relato, Status
from .base import RelatoDAO

# Colunas = campos do model, menos o id. Nomes vêm do código, nunca do usuário.
COLUNAS = [f.name for f in fields(Relato) if f.name != "id"]


def _valores(relato: Relato) -> dict:
    return {**asdict(relato), "categoria": relato.categoria.value, "status": relato.status.value}


def _modelo(linha: sqlite3.Row) -> Relato:
    return Relato(**{**dict(linha), "categoria": Categoria(linha["categoria"]), "status": Status(linha["status"])})


class SQLiteRelatoDAO(RelatoDAO):
    def __init__(self, conexao: sqlite3.Connection):
        self.db = conexao

    def inserir(self, relato: Relato) -> Relato:
        marcas = ", ".join(f":{c}" for c in COLUNAS)
        cursor = self.db.execute(f"INSERT INTO relato ({', '.join(COLUNAS)}) VALUES ({marcas})", _valores(relato))
        relato.id = cursor.lastrowid
        return relato

    def atualizar(self, relato: Relato) -> None:
        trocas = ", ".join(f"{c} = :{c}" for c in COLUNAS)
        self.db.execute(f"UPDATE relato SET {trocas} WHERE id = :id", _valores(relato))

    def por_id(self, relato_id: int) -> Relato | None:
        linha = self.db.execute("SELECT * FROM relato WHERE id = ?", (relato_id,)).fetchone()
        return _modelo(linha) if linha else None

    def listar(self) -> list[Relato]:
        return self._varios("SELECT * FROM relato ORDER BY data, id")

    def listar_por_status(self, status: Status) -> list[Relato]:
        return self._varios("SELECT * FROM relato WHERE status = ? ORDER BY data DESC, id DESC", status.value)

    def pendentes_para(self, usuario_id: int) -> list[Relato]:
        return self._varios(
            """SELECT * FROM relato r
               WHERE r.status = 'aguardando'
                 AND r.usuario_id IS NOT ?
                 AND NOT EXISTS (SELECT 1 FROM confirmacao c WHERE c.relato_id = r.id AND c.usuario_id = ?)""",
            usuario_id, usuario_id,
        )

    def contar_do_dia(self, usuario_id: int, data: str) -> int:
        return self.db.execute(
            "SELECT COUNT(*) FROM relato WHERE usuario_id = ? AND data = ?", (usuario_id, data)
        ).fetchone()[0]

    def registrar_confirmacao(self, relato_id: int, usuario_id: int, foto: str | None, data: str) -> bool:
        cursor = self.db.execute(
            "INSERT OR IGNORE INTO confirmacao (relato_id, usuario_id, foto, data) VALUES (?, ?, ?, ?)",
            (relato_id, usuario_id, foto, data),
        )
        if cursor.rowcount == 0:
            return False
        # Soma no próprio SQL: duas confirmações ao mesmo tempo não se sobrescrevem.
        self.db.execute("UPDATE relato SET confirmacoes = confirmacoes + 1 WHERE id = ?", (relato_id,))
        return True

    def ja_confirmou(self, relato_id: int, usuario_id: int) -> bool:
        return self.db.execute(
            "SELECT 1 FROM confirmacao WHERE relato_id = ? AND usuario_id = ?", (relato_id, usuario_id)
        ).fetchone() is not None

    def contar_pontos(self, usuario_id: int) -> int:
        return self.db.execute(
            """SELECT (SELECT COUNT(*) FROM relato WHERE usuario_id = ? AND status <> 'rejeitado')
                    + (SELECT COUNT(*) FROM confirmacao WHERE usuario_id = ?)""",
            (usuario_id, usuario_id),
        ).fetchone()[0]

    def _varios(self, sql: str, *valores) -> list[Relato]:
        return [_modelo(linha) for linha in self.db.execute(sql, valores)]
