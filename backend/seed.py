"""Carrega a base simulada do dashboard no banco e cria a conta da secretaria.

Rodar (dentro de backend/):  python seed.py
A senha da conta da secretaria é pedida no terminal (ou vem de AVISA_SENHA_SECRETARIA).
"""

import getpass
import json
import os
from pathlib import Path

from avisa_backend.config import Config
from avisa_backend.dao import SQLiteReferenciaDAO, SQLiteRelatoDAO, SQLiteUsuarioDAO
from avisa_backend.database.conexao import conectar, criar_tabelas
from avisa_backend.models import Bairro, Categoria, ChuvaMensal, Papel, Relato, Status, Usuario
from avisa_backend.services import seguranca

BASE = Path(__file__).parent.parent / "dados" / "base_simulada.json"
EMAIL_SECRETARIA = "secretaria@avisa.test"


def carregar_base(db, base: dict) -> int:
    """Só carrega com a tabela de relatos vazia, para não duplicar."""
    relatos, referencias = SQLiteRelatoDAO(db), SQLiteReferenciaDAO(db)
    if relatos.listar():
        return 0
    with db:
        for b in base["bairros"]:
            referencias.salvar_bairro(Bairro(b["nome"], b["lat"], b["lon"]))
        for c in base["chuva_mensal"]:
            referencias.salvar_chuva(ChuvaMensal(c["mes"], c["chuva_mm"], c["dias"]))
        prevista = base["previsao_chuva"]
        referencias.salvar_chuva(ChuvaMensal(prevista["mes"], prevista["chuva_mm"], 0, prevista=True))
        for r in base["relatos"]:
            campos = {k: v for k, v in r.items() if k not in ("id", "categoria", "status")}
            relatos.inserir(Relato(categoria=Categoria(r["categoria"]), status=Status(r["status"]), **campos))
    return len(base["relatos"])


def criar_secretaria(db) -> None:
    usuarios = SQLiteUsuarioDAO(db)
    if usuarios.por_email(EMAIL_SECRETARIA):
        return
    senha = os.environ.get("AVISA_SENHA_SECRETARIA") or getpass.getpass("Senha da conta da secretaria: ")
    if not seguranca.senha_forte(senha):
        raise SystemExit("A senha precisa de 8 caracteres, uma letra e um número.")
    with db:
        usuarios.inserir(Usuario(
            "Secretaria", EMAIL_SECRETARIA,
            senha_hash=seguranca.gerar_hash_senha(senha), papel=Papel.SECRETARIA,
        ))
    print(f"Conta criada: {EMAIL_SECRETARIA}")


if __name__ == "__main__":
    config = Config()
    criar_tabelas(config.banco)
    db = conectar(config.banco)
    try:
        print(f"{carregar_base(db, json.loads(BASE.read_text(encoding='utf-8')))} relatos carregados.")
        criar_secretaria(db)
    finally:
        db.close()
