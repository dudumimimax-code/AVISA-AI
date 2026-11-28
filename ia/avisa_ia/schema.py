"""Tipos de dados do módulo de IA do AVISA.AÍ."""

from enum import Enum

from pydantic import BaseModel, Field


class Categoria(str, Enum):
    BURACO = "buraco"
    DESCARTE_IRREGULAR = "descarte_irregular"
    ESGOTO = "esgoto"
    DESMATAMENTO = "desmatamento"
    OUTRO = "outro"  # a foto não mostra nenhuma das 4 categorias


class Veracidade(str, Enum):
    REAL = "real"          # foto real, tirada no local, mostra um problema de verdade
    SUSPEITA = "suspeita"  # não dá para ter certeza: borrada, escura, ambígua
    FALSA = "falsa"        # print de tela, foto da internet, montagem, foto de foto


class Nivel(str, Enum):
    I = "I"      # leve
    II = "II"    # médio
    III = "III"  # urgente
    NAO_SE_APLICA = "nao_se_aplica"


class Decisao(str, Enum):
    CONFIRMADO_IA = "confirmado_ia"        # IA confiante: vira relato e ponto no mapa
    PRECISA_VIZINHOS = "precisa_vizinhos"  # confiança baixa: vira task de confirmação
    REJEITADO = "rejeitado"                # falsa, duplicada ou fora do tema


class ClassificacaoIA(BaseModel):
    """O que o modelo de visão devolve sobre as fotos de um relato (1 a 5)."""

    categoria: Categoria
    categoria_confere: bool = Field(description="A categoria vista bate com a que o cidadão escolheu")
    veracidade: Veracidade
    confianca: float = Field(ge=0, le=1)
    nivel: Nivel
    justificativa: str
    sinais_de_fraude: list[str]
    fotos_mesmo_local: bool = Field(True, description="Todas as fotos mostram o mesmo lugar e problema")
    foto_principal: int = Field(1, description="Número (a partir de 1) da foto que melhor mostra o problema")
    fotos_falsas: list[int] = Field([], description="Números das fotos que, sozinhas, seriam falsas")


# Schema enviado ao Claude em output_config.format (structured outputs).
# Mantido à mão para respeitar as regras do modo estrito: todos os campos
# obrigatórios e additionalProperties false.
SCHEMA_CLASSIFICACAO = {
    "type": "object",
    "properties": {
        "categoria": {"type": "string", "enum": [c.value for c in Categoria]},
        "categoria_confere": {"type": "boolean"},
        "veracidade": {"type": "string", "enum": [v.value for v in Veracidade]},
        "confianca": {"type": "number"},
        "nivel": {"type": "string", "enum": [n.value for n in Nivel]},
        "justificativa": {"type": "string"},
        "sinais_de_fraude": {"type": "array", "items": {"type": "string"}},
        "fotos_mesmo_local": {"type": "boolean"},
        "foto_principal": {"type": "integer"},
        "fotos_falsas": {"type": "array", "items": {"type": "integer"}},
    },
    "required": [
        "categoria", "categoria_confere", "veracidade", "confianca",
        "nivel", "justificativa", "sinais_de_fraude",
        "fotos_mesmo_local", "foto_principal", "fotos_falsas",
    ],
    "additionalProperties": False,
}


class Antifraude(BaseModel):
    """Checagens locais, feitas sem IA, antes de chamar o modelo.

    Com várias fotos, os campos resumem o conjunto: hash_imagem e data_foto
    são da primeira foto, tem_exif só é true se todas tiverem metadados e
    distancia_m é a maior distância até o local informado.
    """

    hash_imagem: str
    hashes: list[str] = []
    duplicada_de: str | None = None
    tem_exif: bool
    data_foto: str | None = None
    distancia_m: float | None = None
    alertas: list[str] = []


class Resultado(BaseModel):
    """Resposta final que o app recebe."""

    decisao: Decisao
    motivo: str
    ia: ClassificacaoIA | None = None
    antifraude: Antifraude
    num_fotos: int = 1
    erro_ia: str | None = None
