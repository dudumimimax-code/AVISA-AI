"""JSON do app do cidadão (app/avisa-app/docs/CONTRATO_*.md)."""

from ..models import Relato, Status, Usuario

NIVEIS = {1: "I", 2: "II", 3: "III"}


def usuario(u: Usuario, token: str) -> dict:
    return {
        "id": str(u.id), "nome": u.nome, "email": u.email, "foto": None,
        "token": token, "cpf_cadastrado": u.cpf_cadastrado,
    }


def _status(status: Status) -> str:
    return "aguardando_confirmacao" if status == Status.AGUARDANDO else status.value


def relato_enviado(r: Relato, decisao: str) -> dict:
    ia = None
    if r.confianca is not None:
        ia = {"categoria": r.categoria.value, "nivel": NIVEIS.get(r.nivel), "confianca": r.confianca}
    return {
        "id": str(r.id), "protocolo": r.protocolo, "status": _status(r.status),
        "decisao": decisao, "motivo": r.motivo, "ia": ia,
    }


def task(r: Relato, distancia: int | None, necessarias: int) -> dict:
    return {
        "id": str(r.id), "categoria": r.categoria.value, "nivel": NIVEIS.get(r.nivel),
        "status": _status(r.status), "confirmacoes": r.confirmacoes,
        "confirmacoes_necessarias": necessarias,
        "endereco": r.bairro, "distancia_m": distancia,
        "protocolo": r.protocolo, "resolvido_em": r.resolvido_em,
        "foto_url": None, "foto_depois_url": None,
    }


def confirmacao(r: Relato, total: int, meta: int) -> dict:
    return {
        "relato": {"id": str(r.id), "status": _status(r.status), "confirmacoes": r.confirmacoes},
        "pontos": pontos(total, meta),
    }


def pontos(total: int, meta: int) -> dict:
    return {"total": total, "meta": meta, "cesta_liberada": total >= meta}
