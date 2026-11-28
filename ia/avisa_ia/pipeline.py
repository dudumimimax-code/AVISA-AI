"""Junta antifraude + IA e decide o destino do relato.

Regra do fluxo aprovado no grafo: IA confiante confirma o relato;
confiança baixa vira task para os vizinhos confirmarem com nova foto.
"""

import os
import uuid
from datetime import datetime

from . import antifraude, imagem
from .classificador import Classificador, ErroIA
from .schema import Antifraude, Categoria, ClassificacaoIA, Decisao, Resultado, Veracidade

LIMIAR_CONFIRMAR = float(os.environ.get("AVISA_IA_LIMIAR_CONFIRMAR", "0.8"))
LIMIAR_REJEITAR = float(os.environ.get("AVISA_IA_LIMIAR_REJEITAR", "0.7"))


class Analisador:
    def __init__(self, classificador: Classificador, registro: antifraude.RegistroHashes):
        self.classificador = classificador
        self.registro = registro

    def analisar(
        self,
        foto_bytes: bytes,
        categoria_informada: Categoria,
        local: tuple[float, float] | None = None,
        id_relato: str | None = None,
        agora: datetime | None = None,
    ) -> Resultado:
        foto = imagem.abrir(foto_bytes)
        checagem = antifraude.checar(foto, self.registro, local, agora)

        if checagem.duplicada_de:
            # Não gasta chamada de IA com foto repetida.
            return Resultado(
                decisao=Decisao.REJEITADO,
                motivo=f"Foto repetida: já usada no relato {checagem.duplicada_de}.",
                antifraude=checagem,
            )

        try:
            ia = self.classificador.classificar(imagem.para_base64_jpeg(foto.imagem), categoria_informada)
        except ErroIA as e:
            resultado = Resultado(
                decisao=Decisao.PRECISA_VIZINHOS,
                motivo="IA indisponível; o relato segue para confirmação dos vizinhos.",
                antifraude=checagem,
                erro_ia=str(e),
            )
        else:
            resultado = _decidir(ia, checagem)

        if resultado.decisao != Decisao.REJEITADO:
            self.registro.registrar(id_relato or uuid.uuid4().hex[:12], checagem.hash_imagem)
        return resultado


def _decidir(ia: ClassificacaoIA, checagem: Antifraude) -> Resultado:
    def r(decisao: Decisao, motivo: str) -> Resultado:
        return Resultado(decisao=decisao, motivo=motivo, ia=ia, antifraude=checagem)

    if ia.veracidade == Veracidade.FALSA and ia.confianca >= LIMIAR_REJEITAR:
        return r(Decisao.REJEITADO, "A IA identificou a foto como falsa.")
    if ia.categoria == Categoria.OUTRO and ia.confianca >= LIMIAR_REJEITAR:
        return r(Decisao.REJEITADO, "A foto não mostra buraco, descarte irregular, esgoto nem desmatamento.")

    pendencias = []
    if ia.confianca < LIMIAR_CONFIRMAR:
        pendencias.append(f"confiança da IA de {ia.confianca:.0%}")
    if ia.veracidade != Veracidade.REAL:
        pendencias.append(f"foto {ia.veracidade.value}")
    if not ia.categoria_confere:
        pendencias.append(f"a IA viu {ia.categoria.value}, não a categoria escolhida")
    pendencias.extend(checagem.alertas)

    if pendencias:
        return r(Decisao.PRECISA_VIZINHOS, "Vizinhos precisam confirmar: " + "; ".join(pendencias) + ".")
    return r(Decisao.CONFIRMADO_IA, f"Relato confirmado pela IA: {ia.categoria.value}, nível {ia.nivel.value}.")
