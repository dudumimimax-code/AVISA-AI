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
from .pipeline import MAXIMO_FOTOS, Analisador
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
    categoria: Categoria = Form(..., description="Categoria escolhida pelo morador"),
    fotos: list[UploadFile] | None = File(
        None, description=f"De 1 a {MAXIMO_FOTOS} fotos do mesmo problema, na ordem: de longe, de perto, com escala"
    ),
    foto: UploadFile | None = File(None, description="Uma foto só (formato antigo; prefira 'fotos')"),
    lat: float | None = Form(None),
    lon: float | None = Form(None),
    id_relato: str | None = Form(None),
) -> Resultado:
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
    try:
        return analisador().analisar(dados, categoria, local, id_relato)
    except UnidentifiedImageError:
        raise HTTPException(400, "Arquivo não é uma imagem válida.")
