# API da IA do AVISA.AÍ em container, para rodar na nuvem (Render, Cloud Run, Fly...) ou no PC.
# Variáveis: ANTHROPIC_API_KEY (segredo, obrigatória), AVISA_CHAVE_LANCAMENTO (segredo),
# AVISA_ORIGENS (ex.: https://SEU-USUARIO.github.io), AVISA_IA_MODELO, AVISA_IA_ESFORCO.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PORT=8000 \
    AVISA_IA_HASHES=/dados/hashes.json AVISA_IA_FOTOS=/dados/fotos
WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY avisa_ia ./avisa_ia

RUN useradd --create-home avisa && mkdir -p /dados && chown avisa /dados
USER avisa

EXPOSE 8000
# A nuvem diz a porta em $PORT.
CMD ["sh", "-c", "uvicorn avisa_ia.api:app --host 0.0.0.0 --port ${PORT}"]
