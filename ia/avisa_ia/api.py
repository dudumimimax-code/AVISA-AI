"""API local que o app chama.

Rodar:  uvicorn avisa_ia.api:app --reload --port 8000
Docs interativas: http://localhost:8000/docs
"""

import os
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import UnidentifiedImageError

from .antifraude import RegistroHashes
from .classificador import ClassificadorClaude
from .pipeline import Analisador
from .schema import Categoria, Resultado

TAMANHO_MAXIMO = 15 * 1024 * 1024  # 15 MB
ARQUIVO_HASHES = Path(os.environ.get("AVISA_IA_HASHES", Path(__file__).parent.parent / "dados_locais" / "hashes.json"))

app = FastAPI(title="AVISA.AÍ · IA", version="0.1.0")
# Libera o app web local chamar esta API durante o hackathon.
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

_analisador: Analisador | None = None


def analisador() -> Analisador:
    global _analisador
    if _analisador is None:
        _analisador = Analisador(ClassificadorClaude(), RegistroHashes(ARQUIVO_HASHES))
    return _analisador


@app.get("/saude")
def saude() -> dict:
    return {"ok": True}


@app.post("/analisar", response_model=Resultado)
async def analisar(
    foto: UploadFile = File(..., description="Foto do problema (JPEG, PNG ou HEIC convertido)"),
    categoria: Categoria = Form(..., description="Categoria escolhida pelo morador"),
    lat: float | None = Form(None),
    lon: float | None = Form(None),
    id_relato: str | None = Form(None),
) -> Resultado:
    dados = await foto.read()
    if not dados:
        raise HTTPException(400, "Foto vazia.")
    if len(dados) > TAMANHO_MAXIMO:
        raise HTTPException(413, "Foto maior que 15 MB.")
    local = (lat, lon) if lat is not None and lon is not None else None
    try:
        return analisador().analisar(dados, categoria, local, id_relato)
    except UnidentifiedImageError:
        raise HTTPException(400, "Arquivo não é uma imagem válida.")
