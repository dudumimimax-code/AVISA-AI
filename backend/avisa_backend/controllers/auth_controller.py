from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from ..models import Usuario
from ..services.auth_service import AuthService
from ..views import app_view
from .dependencias import auth_service, usuario_logado

router = APIRouter(tags=["autenticação"])


class Registro(BaseModel):
    nome: str = Field(max_length=120)
    email: str = Field(max_length=200)
    cpf: str = Field(max_length=20)
    senha: str = Field(max_length=200)


class Login(BaseModel):
    email: str = Field(max_length=200)
    senha: str = Field(max_length=200)


class Google(BaseModel):
    id_token: str


class Cpf(BaseModel):
    cpf: str = Field(max_length=20)


@router.post("/auth/registro")
def registrar(dados: Registro, auth: AuthService = Depends(auth_service)):
    return app_view.usuario(*auth.registrar(dados.nome, dados.email, dados.cpf, dados.senha))


@router.post("/auth/login")
def entrar(dados: Login, auth: AuthService = Depends(auth_service)):
    return app_view.usuario(*auth.entrar(dados.email, dados.senha))


@router.post("/auth/google")
def google(dados: Google, auth: AuthService = Depends(auth_service)):
    return app_view.usuario(*auth.entrar_com_google(dados.id_token))


@router.post("/usuarios/me/cpf", status_code=204)
def definir_cpf(dados: Cpf, usuario: Usuario = Depends(usuario_logado), auth: AuthService = Depends(auth_service)):
    auth.definir_cpf(usuario, dados.cpf)
