"""Rotas do dashboard. Todas exigem conta com papel 'secretaria'."""

from datetime import date

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from ..models import Status
from ..services.painel_service import PainelService
from ..views import painel_view
from .dependencias import painel_service, secretaria

router = APIRouter(prefix="/painel", tags=["painel"], dependencies=[Depends(secretaria)])


class NovoStatus(BaseModel):
    status: Status


@router.get("/base")
def base(servico: PainelService = Depends(painel_service)):
    return painel_view.base(*servico.base(), hoje=date.today())


@router.patch("/relatos/{relato_id}/status")
def mudar_status(relato_id: int, dados: NovoStatus, servico: PainelService = Depends(painel_service)):
    return painel_view.relato(servico.mudar_status(relato_id, dados.status))
