import sqlite3

from ..models import Bairro, ChuvaMensal
from .base import ReferenciaDAO


class SQLiteReferenciaDAO(ReferenciaDAO):
    def __init__(self, conexao: sqlite3.Connection):
        self.db = conexao

    def bairros(self) -> list[Bairro]:
        return [Bairro(**dict(linha)) for linha in self.db.execute("SELECT * FROM bairro ORDER BY rowid")]

    def salvar_bairro(self, bairro: Bairro) -> None:
        self.db.execute(
            "INSERT INTO bairro (nome, lat, lon) VALUES (?, ?, ?) "
            "ON CONFLICT (nome) DO UPDATE SET lat = excluded.lat, lon = excluded.lon",
            (bairro.nome, bairro.lat, bairro.lon),
        )

    def chuvas(self) -> list[ChuvaMensal]:
        return [
            ChuvaMensal(linha["mes"], linha["chuva_mm"], linha["dias"], bool(linha["prevista"]))
            for linha in self.db.execute("SELECT * FROM chuva_mensal ORDER BY mes")
        ]

    def salvar_chuva(self, chuva: ChuvaMensal) -> None:
        self.db.execute(
            "INSERT OR REPLACE INTO chuva_mensal (mes, chuva_mm, dias, prevista) VALUES (?, ?, ?, ?)",
            (chuva.mes, chuva.chuva_mm, chuva.dias, int(chuva.prevista)),
        )
