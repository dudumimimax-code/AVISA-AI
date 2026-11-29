"""Monta a aplicação.

Rodar (dentro de backend/):  uvicorn avisa_backend.main:app --reload --port 8001
"""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import Config
from .controllers import auth_controller, painel_controller, relato_controller
from .database.conexao import criar_tabelas
from .erros import ErroNegocio


def criar_app(config: Config | None = None) -> FastAPI:
    config = config or Config()
    criar_tabelas(config.banco)

    app = FastAPI(title="AVISA.AÍ · Backend", version="0.1.0")
    app.state.config = config
    app.add_middleware(CORSMiddleware, allow_origins=list(config.origens), allow_methods=["*"], allow_headers=["*"])

    @app.exception_handler(ErroNegocio)
    def erro_negocio(_: Request, erro: ErroNegocio):
        return JSONResponse({"detail": erro.mensagem}, status_code=erro.status)

    @app.exception_handler(RequestValidationError)
    def erro_validacao(_: Request, __: RequestValidationError):
        # O app só mostra `detail` quando é texto. Não repetimos o corpo: pode ter senha ou CPF.
        return JSONResponse({"detail": "Dados incompletos ou inválidos."}, status_code=422)

    @app.get("/saude")
    def saude():
        return {"ok": True}

    for controller in (auth_controller, relato_controller, painel_controller):
        app.include_router(controller.router)
    return app


app = criar_app()
