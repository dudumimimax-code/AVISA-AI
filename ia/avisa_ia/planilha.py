"""Registro dos relatos na planilha Google (Apps Script em planilha/Code.gs).

Liga com duas variáveis de ambiente (só no servidor, nunca no app):
  AVISA_PLANILHA_URL   = URL do App da Web do Apps Script (termina em /exec)
  AVISA_PLANILHA_CHAVE = CHAVE_GRAVACAO que o setup() da planilha mostrou
Sem elas, nada é gravado (uso local e testes).
"""

import base64
import json
import logging
import os
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

from . import imagem
from .schema import Decisao, Resultado

log = logging.getLogger("avisa.planilha")
FUSO = timezone(timedelta(hours=-3), "Brasília")  # sem horário de verão desde 2019; não depende de tzdata

# Mesmos nomes de status e nível da base do dashboard (dados/README.md).
STATUS = {
    Decisao.CONFIRMADO_IA: "confirmado",
    Decisao.PRECISA_VIZINHOS: "aguardando",
    Decisao.REJEITADO: "rejeitado",
}
NIVEL = {"I": 1, "II": 2, "III": 3}


def ligada() -> bool:
    return bool(os.environ.get("AVISA_PLANILHA_URL") and os.environ.get("AVISA_PLANILHA_CHAVE"))


def montar_linha(
    resultado: Resultado,
    *,
    id_relato: str,
    categoria_escolhida: str,
    lat: float | None,
    lon: float | None,
    cep: str | None,
    agora: datetime | None = None,
) -> dict:
    agora = agora or datetime.now(FUSO)
    ia = resultado.ia
    # Categoria do relato: a que a IA viu, se ela tem certeza; senão a do morador.
    categoria = ia.categoria.value if ia and ia.categoria.value != "outro" else categoria_escolhida
    return {
        "id": id_relato,
        "protocolo": f"AVS-{agora:%Y}-{id_relato.upper()}",
        "criado_em": agora.isoformat(timespec="seconds"),
        "data": agora.date().isoformat(),
        "categoria": categoria,
        "categoria_escolhida": categoria_escolhida,
        "nivel": NIVEL.get(ia.nivel.value) if ia else None,
        "lat": lat,
        "lon": lon,
        "cep": cep,
        "status": STATUS[resultado.decisao],
        "validado_por": "ia" if resultado.decisao == Decisao.CONFIRMADO_IA else None,
        "decisao": resultado.decisao.value,
        "confianca": ia.confianca if ia else None,
        "veracidade": ia.veracidade.value if ia else None,
        "justificativa": ia.justificativa if ia else resultado.motivo,
        "alertas": resultado.antifraude.alertas,
        "num_fotos": resultado.num_fotos,
        "erro_ia": resultado.erro_ia,
        "confirmacoes": 0,
        "resolvido_em": None,
    }


def foto_principal(fotos: list[bytes], resultado: Resultado) -> str | None:
    """A foto que a IA apontou como a que melhor mostra o problema, já reduzida, em base64."""
    if not fotos:
        return None
    n = resultado.ia.foto_principal if resultado.ia else 1
    try:
        return imagem.para_base64_jpeg(imagem.abrir(fotos[n - 1 if 1 <= n <= len(fotos) else 0]).imagem)
    except Exception as erro:
        log.error("não deu para preparar a foto do relato: %s", erro)
        return None


def enviar(linha: dict, fotos: list[bytes] | None = None, resultado: Resultado | None = None) -> bool:
    """Grava uma linha (e a foto principal no Drive). Roda depois da resposta ao app; falha só vira log."""
    if not ligada():
        return False
    pacote = {"chave": os.environ["AVISA_PLANILHA_CHAVE"], "relato": linha}
    if fotos and resultado is not None:
        b64 = foto_principal(fotos, resultado)
        if b64:
            pacote["foto"] = {"base64": b64}
    corpo = json.dumps(pacote).encode()
    pedido = urllib.request.Request(
        os.environ["AVISA_PLANILHA_URL"], data=corpo, headers={"Content-Type": "application/json"}, method="POST"
    )
    try:
        # O Apps Script responde com redirecionamento; o urllib segue sozinho.
        with urllib.request.urlopen(pedido, timeout=40) as resposta:
            retorno = json.loads(resposta.read() or b"{}")
    except Exception as erro:  # rede, Google fora do ar, URL errada
        log.error("relato %s não foi para a planilha: %s", linha.get("id"), erro)
        return False
    if not retorno.get("ok"):
        log.error("planilha recusou o relato %s: %s", linha.get("id"), retorno.get("erro"))
        return False
    return True


# --- Leitura e confirmações (para o app no GitHub Pages, sem servidor no PC) ---
# AVISA_PLANILHA_LEITURA = CHAVE_LEITURA (a mesma que vai no painel). Sem ela, a API não lê a planilha.


def leitura_ligada() -> bool:
    return bool(os.environ.get("AVISA_PLANILHA_URL") and os.environ.get("AVISA_PLANILHA_LEITURA"))


def _get(**parametros) -> dict:
    consulta = urllib.parse.urlencode({"chave": os.environ["AVISA_PLANILHA_LEITURA"], **parametros})
    with urllib.request.urlopen(f"{os.environ['AVISA_PLANILHA_URL']}?{consulta}", timeout=40) as resposta:
        return json.loads(resposta.read() or b"{}")


def ler_relatos() -> list[dict]:
    """Todas as linhas da planilha (o doGet do Code.gs). Erro de rede sobe para quem chamou."""
    corpo = _get()
    if not corpo.get("ok"):
        raise RuntimeError(corpo.get("erro") or "planilha recusou a leitura")
    return corpo.get("relatos") or []


def ler_foto(id_relato: str) -> bytes | None:
    """Foto principal do relato, guardada no Drive pelo Code.gs. None se não houver."""
    try:
        corpo = _get(foto=id_relato)
    except Exception as erro:
        log.error("não deu para ler a foto %s da planilha: %s", id_relato, erro)
        return None
    if not corpo.get("ok") or not corpo.get("base64"):
        return None
    return base64.b64decode(corpo["base64"])


def confirmar(id_relato: str, necessarias: int) -> dict:
    """Soma uma confirmação de vizinho. Com `necessarias`, o relato passa a confirmado. Devolve o novo estado."""
    pacote = {"chave": os.environ["AVISA_PLANILHA_CHAVE"], "acao": "confirmar", "id": id_relato, "necessarias": necessarias}
    pedido = urllib.request.Request(
        os.environ["AVISA_PLANILHA_URL"], data=json.dumps(pacote).encode(),
        headers={"Content-Type": "application/json"}, method="POST",
    )
    with urllib.request.urlopen(pedido, timeout=40) as resposta:
        retorno = json.loads(resposta.read() or b"{}")
    if not retorno.get("ok"):
        raise RuntimeError(retorno.get("erro") or "planilha recusou a confirmação")
    return {"confirmacoes": int(retorno.get("confirmacoes") or 0), "status": retorno.get("status")}
