"""Conexão com o SQLite. Para trocar de banco, mexa aqui, no schema.sql e nos DAOs."""

import sqlite3
from pathlib import Path

SCHEMA = Path(__file__).with_name("schema.sql")


def conectar(caminho: Path | str) -> sqlite3.Connection:
    # check_same_thread=False: o FastAPI pode abrir e usar a conexão em threads diferentes
    # (cada requisição continua tendo a sua).
    conexao = sqlite3.connect(caminho, check_same_thread=False)
    conexao.row_factory = sqlite3.Row
    conexao.execute("PRAGMA foreign_keys = ON")
    return conexao


def criar_tabelas(caminho: Path) -> None:
    caminho.parent.mkdir(parents=True, exist_ok=True)
    conexao = conectar(caminho)
    try:
        conexao.executescript(SCHEMA.read_text(encoding="utf-8"))
    finally:
        conexao.close()
