"""Junta antifraude + IA e decide o destino do relato.

Regra do fluxo aprovado no grafo: IA confiante confirma o relato;
confiança baixa vira task para os vizinhos confirmarem com nova foto.
"""

import os
import uuid
from datetime import datetime

from . import antifraude, imagem, municipio
from .classificador import Classificador, ErroIA
from .schema import Antifraude, Categoria, ClassificacaoIA, Decisao, Resultado, Veracidade

LIMIAR_CONFIRMAR = float(os.environ.get("AVISA_IA_LIMIAR_CONFIRMAR", "0.8"))
LIMIAR_REJEITAR = float(os.environ.get("AVISA_IA_LIMIAR_REJEITAR", "0.7"))
# O AVISA.AÍ é de Cotia: relato com localização fora do município é recusado. "0" desliga (testes de outra cidade).
SO_COTIA = os.environ.get("AVISA_SO_COTIA", "1") != "0"


MAXIMO_FOTOS = 5


class Analisador:
    def __init__(self, classificador: Classificador, registro: antifraude.RegistroHashes):
        self.classificador = classificador
        self.registro = registro

    def analisar(
        self,
        fotos_bytes: bytes | list[bytes],
        categoria_informada: Categoria,
        local: tuple[float, float] | None = None,
        id_relato: str | None = None,
        agora: datetime | None = None,
    ) -> Resultado:
        """Analisa um relato com 1 a 5 fotos do mesmo problema."""
        if isinstance(fotos_bytes, bytes):
            fotos_bytes = [fotos_bytes]
        if not 1 <= len(fotos_bytes) <= MAXIMO_FOTOS:
            raise ValueError(f"o relato precisa ter de 1 a {MAXIMO_FOTOS} fotos")

        fotos = [imagem.abrir(b) for b in fotos_bytes]
        num = len(fotos)
        checagem = antifraude.checar_conjunto(fotos, self.registro, local, agora)

        if checagem.duplicada_de:
            # Não gasta chamada de IA com foto repetida.
            return Resultado(
                decisao=Decisao.REJEITADO,
                motivo=f"Foto repetida: já usada no relato {checagem.duplicada_de}.",
                antifraude=checagem,
                num_fotos=num,
            )

        if SO_COTIA:
            # Posições conhecidas: a do celular na hora do relato e o GPS gravado nas fotos.
            pontos = ([local] if local else []) + [f.exif_gps for f in fotos if f.exif_gps]
            if pontos and not any(municipio.dentro(lat, lon) for lat, lon in pontos):
                # Não gasta chamada de IA com relato de outra cidade.
                return Resultado(
                    decisao=Decisao.REJEITADO,
                    motivo=f"O local do relato fica fora de {municipio.NOME}. O AVISA.AÍ recebe só problemas dentro do município.",
                    antifraude=checagem,
                    num_fotos=num,
                )

        try:
            ia = self.classificador.classificar([imagem.para_base64_jpeg(f.imagem) for f in fotos], categoria_informada)
        except ErroIA as e:
            resultado = Resultado(
                decisao=Decisao.PRECISA_VIZINHOS,
                motivo="IA indisponível; o relato segue para confirmação dos vizinhos.",
                antifraude=checagem,
                num_fotos=num,
                erro_ia=str(e),
            )
        else:
            resultado = _decidir(_corrigir_indices(ia, num), checagem, num)

        if resultado.decisao != Decisao.REJEITADO:
            self.registro.registrar(id_relato or uuid.uuid4().hex[:12], checagem.hashes)
        return resultado


def _corrigir_indices(ia: ClassificacaoIA, num: int) -> ClassificacaoIA:
    """Garante que os números de foto devolvidos pela IA existem no relato."""
    principal = ia.foto_principal if 1 <= ia.foto_principal <= num else 1
    falsas = sorted({i for i in ia.fotos_falsas if 1 <= i <= num})
    mesmo_local = ia.fotos_mesmo_local or num == 1
    return ia.model_copy(update={"foto_principal": principal, "fotos_falsas": falsas, "fotos_mesmo_local": mesmo_local})


def _decidir(ia: ClassificacaoIA, checagem: Antifraude, num: int = 1) -> Resultado:
    def r(decisao: Decisao, motivo: str) -> Resultado:
        return Resultado(decisao=decisao, motivo=motivo, ia=ia, antifraude=checagem, num_fotos=num)

    if ia.veracidade == Veracidade.FALSA and ia.confianca >= LIMIAR_REJEITAR:
        quem = "as fotos" if num > 1 else "a foto"
        return r(Decisao.REJEITADO, f"A IA identificou {quem} como falsa{'s' if num > 1 else ''}.")
    if ia.categoria == Categoria.OUTRO and ia.confianca >= LIMIAR_REJEITAR:
        quem = "As fotos não mostram" if num > 1 else "A foto não mostra"
        return r(Decisao.REJEITADO, f"{quem} buraco, descarte irregular, esgoto nem desmatamento.")
    if not ia.fotos_mesmo_local and ia.confianca >= LIMIAR_REJEITAR:
        return r(Decisao.REJEITADO, "As fotos mostram lugares ou problemas diferentes.")

    pendencias = []
    if ia.confianca < LIMIAR_CONFIRMAR:
        pendencias.append(f"confiança da IA de {ia.confianca:.0%}")
    if ia.veracidade != Veracidade.REAL:
        pendencias.append(f"foto{'s' if num > 1 else ''} {ia.veracidade.value}")
    if ia.fotos_falsas and num > 1:
        nums = ", ".join(str(i) for i in ia.fotos_falsas)
        pendencias.append(f"a IA desconfia da(s) foto(s) {nums}")
    if not ia.fotos_mesmo_local:
        pendencias.append("as fotos podem ser de lugares diferentes")
    if not ia.categoria_confere:
        pendencias.append(f"a IA viu {ia.categoria.value}, não a categoria escolhida")
    pendencias.extend(checagem.alertas)

    if pendencias:
        return r(Decisao.PRECISA_VIZINHOS, "Vizinhos precisam confirmar: " + "; ".join(pendencias) + ".")
    return r(Decisao.CONFIRMADO_IA, f"Relato confirmado pela IA: {ia.categoria.value}, nível {ia.nivel.value}.")
