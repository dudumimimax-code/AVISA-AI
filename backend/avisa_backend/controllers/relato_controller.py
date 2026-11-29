"""Rotas do app do cidadão."""

from fastapi import APIRouter, Depends, File, Form, UploadFile

from ..config import Config
from ..erros import ErroNegocio
from ..models import Categoria, Usuario
from ..services.relato_service import RelatoService
from ..views import app_view
from .dependencias import config, ler_foto, relato_service, usuario_logado

router = APIRouter(tags=["app"])
MAXIMO_FOTOS = 5


@router.post("/relatos")
def criar(
    categoria: Categoria = Form(...),
    fotos: list[UploadFile] | None = File(None),
    foto: UploadFile | None = File(None),  # o app hoje envia uma só, neste campo
    lat: float | None = Form(None),
    lng: float | None = Form(None),
    lon: float | None = Form(None),
    usuario: Usuario = Depends(usuario_logado),
    servico: RelatoService = Depends(relato_service),
):
    arquivos = [*(fotos or []), *([foto] if foto else [])]
    if not 1 <= len(arquivos) <= MAXIMO_FOTOS:
        raise ErroNegocio(400, f"Envie de 1 a {MAXIMO_FOTOS} fotos.")
    relato, decisao = servico.criar(usuario, categoria, [ler_foto(a) for a in arquivos], lat, lng, lon)
    return app_view.relato_enviado(relato, decisao)


@router.get("/tasks")
def tasks(
    status: str | None = None,
    lat: float | None = None,
    lng: float | None = None,
    usuario: Usuario = Depends(usuario_logado),
    servico: RelatoService = Depends(relato_service),
    cfg: Config = Depends(config),
):
    if status == "resolvido":
        lista = servico.resolvidos(lat, lng)
    else:
        lista = servico.tasks(usuario, lat, lng)
    return [app_view.task(r, distancia, cfg.confirmacoes_necessarias) for r, distancia in lista]


@router.post("/relatos/{relato_id}/confirmacoes")
def confirmar(
    relato_id: int,
    foto: UploadFile = File(...),
    usuario: Usuario = Depends(usuario_logado),
    servico: RelatoService = Depends(relato_service),
    cfg: Config = Depends(config),
):
    relato = servico.confirmar(usuario, relato_id, ler_foto(foto))
    return app_view.confirmacao(relato, servico.pontos(usuario), cfg.pontos_meta)


@router.get("/pontos/me")
def pontos(
    usuario: Usuario = Depends(usuario_logado),
    servico: RelatoService = Depends(relato_service),
    cfg: Config = Depends(config),
):
    return app_view.pontos(servico.pontos(usuario), cfg.pontos_meta)
