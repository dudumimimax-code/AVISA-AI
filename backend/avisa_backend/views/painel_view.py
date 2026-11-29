"""JSON do dashboard: mesmo formato de dados/base_simulada.json."""

from datetime import date

from ..models import Bairro, ChuvaMensal, Relato


def relato(r: Relato) -> dict:
    return {
        "id": str(r.id), "protocolo": r.protocolo, "categoria": r.categoria.value,
        # A IA pode estar fora do ar: sem nível, o painel trata como leve.
        "nivel": r.nivel or 1,
        "bairro": r.bairro, "lat": r.lat, "lon": r.lon, "data": r.data,
        "chuva_mm_7d": r.chuva_mm_7d, "status": r.status.value, "validado_por": r.validado_por,
        "confirmacoes": r.confirmacoes, "resolvido_em": r.resolvido_em,
    }


def base(relatos: list[Relato], bairros: list[Bairro], chuvas: list[ChuvaMensal], hoje: date) -> dict:
    prevista = next((c for c in chuvas if c.prevista), None)
    return {
        "aviso": "Protótipo: a base pode conter DADOS FICTÍCIOS de demonstração.",
        "municipio": "Cotia/SP",
        "gerado_para": hoje.isoformat(),
        "previsao_chuva": {"mes": prevista.mes, "chuva_mm": prevista.chuva_mm} if prevista else None,
        "bairros": [{"nome": b.nome, "lat": b.lat, "lon": b.lon} for b in bairros],
        "chuva_mensal": [
            {"mes": c.mes, "chuva_mm": c.chuva_mm, "dias": c.dias} for c in chuvas if not c.prevista
        ],
        "relatos": [relato(r) for r in relatos],
    }
