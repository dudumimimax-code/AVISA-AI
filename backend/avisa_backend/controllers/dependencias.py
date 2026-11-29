"""Monta conexão -> DAOs -> services para cada requisição."""

import sqlite3
from collections.abc import Iterator

from fastapi import Depends, Request, UploadFile
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from ..config import Config
from ..dao import SQLiteReferenciaDAO, SQLiteRelatoDAO, SQLiteSessaoDAO, SQLiteUsuarioDAO
from ..database.conexao import conectar
from ..erros import ErroNegocio
from ..models import Papel, Usuario
from ..services.auth_service import AuthService
from ..services.ia_client import ClienteIA
from ..services.painel_service import PainelService
from ..services.relato_service import RelatoService

TAMANHO_MAXIMO = 15 * 1024 * 1024  # mesmo limite da API da IA
_bearer = HTTPBearer(auto_error=False)


def config(request: Request) -> Config:
    return request.app.state.config


def conexao(cfg: Config = Depends(config)) -> Iterator[sqlite3.Connection]:
    db = conectar(cfg.banco)
    try:
        yield db
    finally:
        db.close()


def auth_service(db=Depends(conexao), cfg: Config = Depends(config)) -> AuthService:
    return AuthService(db, SQLiteUsuarioDAO(db), SQLiteSessaoDAO(db), cfg)


def relato_service(db=Depends(conexao), cfg: Config = Depends(config)) -> RelatoService:
    return RelatoService(db, SQLiteRelatoDAO(db), SQLiteReferenciaDAO(db), ClienteIA(cfg.url_ia), cfg)


def painel_service(db=Depends(conexao)) -> PainelService:
    return PainelService(db, SQLiteRelatoDAO(db), SQLiteReferenciaDAO(db))


def usuario_logado(
    credencial: HTTPAuthorizationCredentials | None = Depends(_bearer),
    auth: AuthService = Depends(auth_service),
) -> Usuario:
    if not credencial:
        raise ErroNegocio(401, "Entre na sua conta para continuar.")
    return auth.usuario_do_token(credencial.credentials)


def secretaria(usuario: Usuario = Depends(usuario_logado)) -> Usuario:
    if usuario.papel != Papel.SECRETARIA:
        raise ErroNegocio(403, "Acesso restrito à secretaria.")
    return usuario


def ler_foto(arquivo: UploadFile) -> bytes:
    conteudo = arquivo.file.read(TAMANHO_MAXIMO + 1)
    if not conteudo:
        raise ErroNegocio(400, "Foto vazia.")
    if len(conteudo) > TAMANHO_MAXIMO:
        raise ErroNegocio(413, "Foto maior que 15 MB.")
    return conteudo
