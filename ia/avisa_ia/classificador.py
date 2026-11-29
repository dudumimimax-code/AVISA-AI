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

Você recebe de 1 a 5 fotos do mesmo relato e a categoria que o morador \
escolheu. Analise só o que as fotos mostram e dê uma única resposta para o \
conjunto, no formato pedido.

Várias fotos:
- O app pede as fotos nesta ordem: foto 1 de longe (mostra a rua ou o \
terreno e onde fica o problema), foto 2 de perto (o detalhe), foto 3 com algo \
que dá escala (pé, pneu, garrafa, mão). As demais são outros ângulos. O \
morador pode não seguir a ordem: use cada foto pelo que ela mostra.
- Use a foto de longe para entender o local e a foto com escala para medir o \
tamanho e decidir o nível.
- fotos_mesmo_local: true se todas mostram o mesmo lugar e o mesmo problema \
(ângulos e distâncias diferentes valem). false se alguma mostra claramente \
outro lugar ou outro problema. Com uma foto só, true.
- foto_principal: número da foto que melhor mostra o problema para a \
prefeitura (1 se houver uma só).
- fotos_falsas: números das fotos que, olhadas sozinhas, seriam falsas. Lista \
vazia se nenhuma.
- veracidade do conjunto: falsa se a maioria das fotos for falsa; suspeita se \
alguma for falsa ou duvidosa; real se todas forem reais.

Categorias:
- buraco: buraco, cratera ou afundamento na pista de carros ou no caminho de \
pedestres (rua, calçada, estrada, passagem pública), atrapalhando quem passa.
- descarte_irregular: lixo, entulho, móveis ou restos de obra jogados em local \
indevido (terreno, calçada, beira de rio, rua).
- esgoto: problema de saneamento com esgoto à vista: esgoto a céu aberto \
(vala ou córrego recebendo esgoto), cano ou tubulação de esgoto estourada ou \
vazando, bueiro ou poço de visita transbordando esgoto.
- desmatamento: árvores cortadas ou queimadas, área de mata derrubada, \
queimada em vegetação (mato, árvores, pasto).
- outro: a foto não mostra nenhuma das categorias acima.

Antes de aceitar buraco ou esgoto, procure a evidência na própria foto. Não \
aceite só porque o morador disse: há quem tente ganhar pontos com qualquer \
foto.
- buraco só vale com as duas coisas: uma falha com profundidade no piso, e ela \
estar onde carros ou pessoas passam. São outro: rachadura, desgaste, remendo, \
tampa de bueiro no lugar, lombada, sombra ou mancha no asfalto; buraco em \
quintal, terreno particular, gramado ou canteiro fora da passagem; vala de obra \
isolada e sinalizada.
- esgoto só vale com sinal de esgoto: água escura, acinzentada ou com espuma, \
dejetos ou lodo, saindo de cano, bueiro ou vala, ou correndo em vala ou \
córrego. São outro: córrego ou rio com água de aparência limpa, poça ou \
enxurrada de chuva (mesmo barrenta), vazamento de água limpa, cano, vala ou \
bueiro seco e inteiro, e problema dentro de casa.
- Se a foto não deixa decidir (não dá para ver se o buraco está na passagem ou \
se a água é esgoto), mantenha a categoria, marque a veracidade suspeita, use \
confianca abaixo de 0.7 e diga na justificativa o que falta ver: os vizinhos \
confirmam no local.
- Na justificativa de buraco, diga quem ele atrapalha (carros, pedestres); na \
de esgoto, diga de onde sai e qual é o sinal de esgoto.

Lixo, entulho ou restos queimados no chão (cinzas com tijolo, plástico, \
madeira de obra) são descarte_irregular, não desmatamento. Só use \
desmatamento quando o que queimou ou foi cortado é vegetação.

Veracidade:
- real: foto tirada no local, com um problema de verdade visível.
- suspeita: não dá para ter certeza (borrada, escura, enquadramento que não \
mostra o problema, cena ambígua).
- falsa: imagem de um problema das categorias acima que não foi tirada no \
local: print de tela, foto de outra tela ou de papel, marca d'água ou crédito \
de agência, cara de banco de imagens, montagem, desenho, imagem gerada por IA.

Desenho, pintura, ilustração, print de tela e foto de outra tela são sempre \
falsa, com ou sem problema visível. Foto com carimbo de endereço ou cidade \
que não é Cotia (SP) também é falsa.

Fora esses casos, se a foto não mostra nenhum problema (categoria outro), a \
veracidade é real ou suspeita, nunca falsa, mesmo que pareça foto da \
internet.

Nível de gravidade (use nao_se_aplica se a categoria for outro ou a foto falsa). \
Use toda a escala: não escolha II só por estar em dúvida.
- I (leve): pequeno e localizado, sem risco imediato.
  buraco: na passagem, mas raso e menor que um pneu, dá para passar por cima.
  descarte_irregular: poucos sacos ou objetos, ou restos já queimados num \
canto pequeno.
  esgoto: poça ou fio de esgoto, sem chegar à rua.
  desmatamento: poucas árvores ou um trecho pequeno de mato queimado, já \
apagado.
- II (médio): atrapalha ou pode piorar logo.
  buraco: obriga carro ou pedestre a desviar, do tamanho de um pneu ou maior.
  descarte_irregular: monte de entulho, móveis ou lixo ocupando calçada ou \
terreno.
  esgoto: escorrendo pela calçada ou pela rua.
  desmatamento: área visível derrubada ou queimada, mas sem fogo ativo.
- III (urgente): risco à segurança ou à saúde agora.
  buraco: cratera que ocupa a faixa, afundamento de pista, pode causar acidente.
  descarte_irregular: grande volume, bloqueando rua ou córrego, ou lixo \
queimando.
  esgoto: córrego ou rio poluído, bueiro transbordando, esgoto em área com \
crianças ou casas.
  desmatamento: fogo ativo, fumaça, ou grande área de mata derrubada.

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
    def classificar(self, imagens_b64: list[str], categoria_informada: Categoria) -> ClassificacaoIA: ...


def conteudo_da_mensagem(imagens_b64: list[str] | str, categoria_informada: Categoria) -> list[dict]:
    """Monta a mensagem: cada foto precedida do seu número, e a categoria no fim."""
    if isinstance(imagens_b64, str):
        imagens_b64 = [imagens_b64]
    total = len(imagens_b64)
    conteudo: list[dict] = []
    for i, b64 in enumerate(imagens_b64, 1):
        if total > 1:
            conteudo.append({"type": "text", "text": f"Foto {i} de {total}:"})
        conteudo.append({"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": b64}})
    conteudo.append({
        "type": "text",
        "text": f"Categoria escolhida pelo morador: {categoria_informada.value}\nTotal de fotos: {total}",
    })
    return conteudo


class ClassificadorClaude:
    def __init__(self, client: anthropic.Anthropic | None = None, modelo: str = MODELO, esforco: str = ESFORCO):
        # Sem argumentos, o SDK lê a credencial do ambiente (ANTHROPIC_API_KEY).
        self.client = client or anthropic.Anthropic(timeout=60, max_retries=2)
        self.modelo = modelo
        self.esforco = esforco

    def classificar(self, imagens_b64: list[str] | str, categoria_informada: Categoria) -> ClassificacaoIA:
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
                messages=[{"role": "user", "content": conteudo_da_mensagem(imagens_b64, categoria_informada)}],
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
