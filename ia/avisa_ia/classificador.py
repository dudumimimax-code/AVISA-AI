"""Classificação da foto com o modelo de visão do Claude."""

import json
import os
from typing import Protocol

import anthropic
from pydantic import ValidationError

from .schema import SCHEMA_CLASSIFICACAO, Categoria, ClassificacaoIA

MODELO = os.environ.get("AVISA_IA_MODELO", "claude-opus-5-5")
# Classificação costuma ir bem com esforço baixo, e a demo precisa de resposta
# em segundos. Suba para "medium" se o nível de gravidade errar muito.
ESFORCO = os.environ.get("AVISA_IA_ESFORCO", "low")

PROMPT_SISTEMA = """\
Você é a IA de validação do AVISA.AÍ, app em que moradores de Cotia (SP) \
fotografam problemas urbanos e ambientais para a prefeitura resolver.

Você recebe uma foto e a categoria que o morador escolheu. Analise só o que \
a foto mostra e responda no formato pedido.

Categorias:
- buraco: buraco, cratera ou afundamento em rua, calçada ou estrada.
- descarte_irregular: lixo, entulho, móveis ou restos de obra jogados em local \
indevido (terreno, calçada, beira de rio, rua).
- esgoto: esgoto a céu aberto, vazamento de esgoto, bueiro transbordando, \
água escura ou espuma escorrendo.
- desmatamento: árvores cortadas ou queimadas, área de mata derrubada, \
queimada em vegetação.
- outro: a foto não mostra nenhuma das categorias acima.

Veracidade:
- real: foto tirada no local, com um problema de verdade visível.
- suspeita: não dá para ter certeza (borrada, escura, enquadramento que não \
mostra o problema, cena ambígua).
- falsa: print de tela, foto de outra tela ou de papel, imagem com marca \
d'água ou cara de banco de imagens, montagem, desenho.

Nível de gravidade (use nao_se_aplica se a categoria for outro ou a foto falsa):
- I (leve): pequeno, sem risco imediato. Ex.: buraco raso, pouco lixo.
- II (médio): atrapalha ou pode piorar logo. Ex.: buraco que obriga desviar, \
monte de entulho, esgoto escorrendo na calçada.
- III (urgente): risco à segurança ou à saúde agora. Ex.: cratera que pode \
causar acidente, esgoto em área com crianças, queimada ativa, desmatamento \
grande.

Regras:
- categoria_confere é true só se a categoria que você viu é a mesma que o \
morador escolheu.
- confianca vai de 0 a 1 e mede o quanto você tem certeza da análise inteira.
- justificativa: uma ou duas frases curtas em português, para a equipe da \
prefeitura ler.
- sinais_de_fraude: liste o que te faz desconfiar da foto; lista vazia se nada.
"""


class ErroIA(Exception):
    """A IA não conseguiu classificar a foto (rede, chave, recusa, resposta inválida)."""


class Classificador(Protocol):
    def classificar(self, imagem_b64: str, categoria_informada: Categoria) -> ClassificacaoIA: ...


class ClassificadorClaude:
    def __init__(self, client: anthropic.Anthropic | None = None, modelo: str = MODELO, esforco: str = ESFORCO):
        # Sem argumentos, o SDK lê a credencial do ambiente (ANTHROPIC_API_KEY).
        self.client = client or anthropic.Anthropic(timeout=60, max_retries=2)
        self.modelo = modelo
        self.esforco = esforco

    def classificar(self, imagem_b64: str, categoria_informada: Categoria) -> ClassificacaoIA:
        try:
            resposta = self.client.beta.messages.create(
                model=self.modelo,
                max_tokens=4096,
                # Se o filtro de segurança recusar a foto, o próprio servidor
                # tenta de novo no modelo reserva recomendado pela Anthropic.
                betas=["server-side-fallback-2026-07-01"],
                fallbacks="default",
                output_config={
                    "effort": self.esforco,
                    "format": {"type": "json_schema", "schema": SCHEMA_CLASSIFICACAO},
                },
                system=PROMPT_SISTEMA,
                messages=[{
                    "role": "user",
                    "content": [
                        {
                            "type": "image",
                            "source": {"type": "base64", "media_type": "image/jpeg", "data": imagem_b64},
                        },
                        {"type": "text", "text": f"Categoria escolhida pelo morador: {categoria_informada.value}"},
                    ],
                }],
            )
        except anthropic.AuthenticationError as e:
            raise ErroIA("chave da API do Claude inválida") from e
        except TypeError as e:
            # Sem nenhuma credencial configurada, o SDK falha ao montar a
            # requisição com TypeError, antes de chegar à API.
            if "authentication method" in str(e):
                raise ErroIA("chave da API do Claude não configurada (ANTHROPIC_API_KEY)") from e
            raise
        except anthropic.RateLimitError as e:
            raise ErroIA("limite de uso da API atingido, tente de novo em instantes") from e
        except anthropic.APIConnectionError as e:
            raise ErroIA("sem conexão com a API do Claude") from e
        except anthropic.APIStatusError as e:
            raise ErroIA(f"erro da API do Claude ({e.status_code})") from e

        if resposta.stop_reason == "refusal":
            raise ErroIA("o modelo recusou analisar esta foto")
        if resposta.stop_reason == "max_tokens":
            raise ErroIA("resposta da IA veio cortada")

        texto = next((b.text for b in resposta.content if b.type == "text"), None)
        if texto is None:
            raise ErroIA("a IA não devolveu texto")
        try:
            dados = json.loads(texto)
            dados["confianca"] = min(max(float(dados.get("confianca", 0)), 0.0), 1.0)
            return ClassificacaoIA.model_validate(dados)
        except (json.JSONDecodeError, ValidationError, TypeError, ValueError) as e:
            raise ErroIA("resposta da IA fora do formato esperado") from e
