"""API local que o app chama.

Rodar:  uvicorn avisa_ia.api:app --reload --port 8000
Docs interativas: http://localhost:8000/docs
"""

import hmac
import os
import uuid
from pathlib import Path

import re

from fastapi import BackgroundTasks, FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from PIL import UnidentifiedImageError

from . import imagem, planilha
from .antifraude import RegistroHashes
from .classificador import ClassificadorClaude
from .pipeline import MAXIMO_FOTOS, Analisador
from .schema import Categoria, Resultado

TAMANHO_MAXIMO = 15 * 1024 * 1024  # 15 MB
# Foto principal de cada relato, reduzida, para o painel mostrar sem abrir o Drive.
PASTA_FOTOS = Path(os.environ.get("AVISA_IA_FOTOS", Path(__file__).parent.parent / "dados_locais" / "fotos"))
ID_SEGURO = re.compile(r"^[A-Za-z0-9_-]{1,64}$")  # vira nome de arquivo: nada de / ou ..
ARQUIVO_HASHES = Path(os.environ.get("AVISA_IA_HASHES", Path(__file__).parent.parent / "dados_locais" / "hashes.json"))

app = FastAPI(title="AVISA.AÍ · IA", version="0.1.0")
# Quem pode chamar pelo navegador. Na nuvem: AVISA_ORIGENS=https://SEU-USUARIO.github.io
ORIGENS = [o.strip() for o in os.environ.get("AVISA_ORIGENS", "*").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=ORIGENS, allow_methods=["*"], allow_headers=["*"])

# Chave de lançamento (vai no link do QR code). Com ela definida, /analisar recusa quem não manda a chave,
# para ninguém gastar os créditos do Claude só por achar a URL. Sem ela (uso local), tudo passa.
CHAVE_LANCAMENTO = os.environ.get("AVISA_CHAVE_LANCAMENTO", "")


def conferir_chave(enviada: str | None) -> None:
    if CHAVE_LANCAMENTO and not hmac.compare_digest((enviada or "").encode(), CHAVE_LANCAMENTO.encode()):
        raise HTTPException(401, "Chave de lançamento ausente ou errada. Abra o app pelo link do QR code.")

_analisador: Analisador | None = None


def analisador() -> Analisador:
    global _analisador
    if _analisador is None:
        _analisador = Analisador(ClassificadorClaude(), RegistroHashes(ARQUIVO_HASHES))
    return _analisador


def guardar_foto(id_relato: str, fotos: list[bytes], resultado: Resultado) -> None:
    """Salva a foto que a IA apontou como principal (lado maior 1568 px, JPEG). Falha só não salva."""
    if not ID_SEGURO.match(id_relato):
        return
    n = resultado.ia.foto_principal if resultado.ia else 1
    try:
        img = imagem.abrir(fotos[n - 1 if 1 <= n <= len(fotos) else 0]).imagem
        img.thumbnail((imagem.LADO_MAXIMO, imagem.LADO_MAXIMO))
        PASTA_FOTOS.mkdir(parents=True, exist_ok=True)
        img.save(PASTA_FOTOS / f"{id_relato}.jpg", format="JPEG", quality=82)
    except Exception:
        pass


@app.get("/fotos/{id_relato}.jpg")
def foto(id_relato: str) -> FileResponse:
    # O id do relato é aleatório (14 caracteres): só quem vê o relato no painel chega na foto.
    arquivo = PASTA_FOTOS / f"{id_relato}.jpg"
    if not ID_SEGURO.match(id_relato) or not arquivo.is_file():
        raise HTTPException(404, "Foto não encontrada.")
    return FileResponse(arquivo, media_type="image/jpeg", headers={"Cache-Control": "private, max-age=3600"})


@app.get("/saude")
def saude() -> dict:
    return {"ok": True}


@app.post("/analisar", response_model=Resultado)
async def analisar(
    tarefas: BackgroundTasks,
    categoria: Categoria = Form(..., description="Categoria escolhida pelo morador"),
    fotos: list[UploadFile] | None = File(
        None, description=f"De 1 a {MAXIMO_FOTOS} fotos do mesmo problema, na ordem: de longe, de perto, com escala"
    ),
    foto: UploadFile | None = File(None, description="Uma foto só (formato antigo; prefira 'fotos')"),
    lat: float | None = Form(None),
    lon: float | None = Form(None),
    lng: float | None = Form(None, description="Posição do relato para o mapa (CEP ou GPS); não entra no antifraude"),
    cep: str | None = Form(None),
    id_relato: str | None = Form(None),
    x_avisa_chave: str | None = Header(None),
) -> Resultado:
    conferir_chave(x_avisa_chave)
    arquivos = [*(fotos or []), *([foto] if foto else [])]
    if not arquivos:
        raise HTTPException(400, "Envie pelo menos uma foto.")
    if len(arquivos) > MAXIMO_FOTOS:
        raise HTTPException(400, f"Envie no máximo {MAXIMO_FOTOS} fotos por relato.")
    dados = []
    for i, arquivo in enumerate(arquivos, 1):
        conteudo = await arquivo.read()
        if not conteudo:
            raise HTTPException(400, f"Foto {i} vazia.")
        if len(conteudo) > TAMANHO_MAXIMO:
            raise HTTPException(413, f"Foto {i} maior que 15 MB.")
        dados.append(conteudo)
    local = (lat, lon) if lat is not None and lon is not None else None
    id_relato = id_relato or uuid.uuid4().hex[:12]
    try:
        resultado = analisador().analisar(dados, categoria, local, id_relato)
    except UnidentifiedImageError:
        raise HTTPException(400, "Arquivo não é uma imagem válida.")
    tarefas.add_task(guardar_foto, id_relato, dados, resultado)
    if planilha.ligada():
        linha = planilha.montar_linha(
            resultado, id_relato=id_relato, categoria_escolhida=categoria.value,
            lat=lat, lon=lon if lon is not None else lng, cep=cep,
        )
        tarefas.add_task(planilha.enviar, linha, dados, resultado)  # grava depois de responder: o morador não espera o Google
    return resultado
