"""Mede quantas fotos a IA acerta, usando a base de teste da Maria.

Organize as fotos assim (o nome da pasta é a resposta certa):

    fotos_teste/
      buraco/              *.jpg
      descarte_irregular/  *.jpg
      esgoto/              *.jpg
      desmatamento/        *.jpg
      outro/               *.jpg   (fotos fora do tema)
      falsa/               *.jpg   (prints, fotos da internet; a IA deve marcar como falsa)
      morador_errou/       (opcional: o morador escolheu a categoria errada)
        esgoto__disse_buraco/              *.jpg
        descarte_irregular__disse_esgoto/  *.jpg

Nas pastas normais, o nome da pasta é ao mesmo tempo o gabarito e a categoria
que o "morador" escolheu. Em morador_errou/, cada pasta se chama
<o que a foto mostra>__disse_<o que o morador escolheu>: a IA recebe a
categoria errada e acerta se disser o que a foto mostra e avisar que a
categoria não confere.

Rodar:  python avaliar.py fotos_teste
Cada foto é uma chamada paga à API do Claude.
"""

import sys
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

from avisa_ia import imagem
from avisa_ia.classificador import Classificador, ClassificadorClaude, ErroIA
from avisa_ia.schema import Categoria, ClassificacaoIA, Veracidade

EXTENSOES = {".jpg", ".jpeg", ".png", ".webp"}
SEPARADOR = "__disse_"
# O morador só escolhe entre as 4 categorias do app; "outro" não aparece para ele.
ESCOLHAS_DO_MORADOR = [c for c in Categoria if c != Categoria.OUTRO]


@dataclass
class Caso:
    esperado: str            # o que a foto mostra: uma categoria ou "falsa"
    informada: Categoria     # o que o morador escolheu no app
    morador_errou: bool


def caso_da_pasta(nome: str) -> Caso:
    """Lê o gabarito e a categoria escolhida pelo morador a partir do nome da pasta."""
    if SEPARADOR in nome:
        mostra, disse = nome.split(SEPARADOR, 1)
        if mostra not in Categoria._value2member_map_:
            raise ValueError(f"'{mostra}' não é uma categoria (use {', '.join(c.value for c in Categoria)})")
        if disse not in {c.value for c in ESCOLHAS_DO_MORADOR}:
            raise ValueError(f"'{disse}' não é uma escolha do morador (use {', '.join(c.value for c in ESCOLHAS_DO_MORADOR)})")
        if mostra == disse:
            raise ValueError("o que a foto mostra e o que o morador disse são iguais; use a pasta normal")
        return Caso(mostra, Categoria(disse), morador_errou=True)
    if nome in {c.value for c in ESCOLHAS_DO_MORADOR}:
        return Caso(nome, Categoria(nome), morador_errou=False)
    if nome in (Categoria.OUTRO.value, "falsa"):
        # Foto fora do tema ou falsa: finge que o morador marcou "buraco".
        return Caso(nome, Categoria.BURACO, morador_errou=False)
    raise ValueError("nome de pasta desconhecido")


def o_que_a_ia_viu(ia: ClassificacaoIA) -> str:
    return "falsa" if ia.veracidade == Veracidade.FALSA else ia.categoria.value


def main(pasta: Path, classificador: Classificador | None = None) -> dict:
    fotos = sorted(p for p in pasta.rglob("*") if p.suffix.lower() in EXTENSOES)
    if not fotos:
        sys.exit(f"Nenhuma foto encontrada em {pasta}")

    classificador = classificador or ClassificadorClaude()
    acertos, total, erros, ignoradas = Counter(), Counter(), [], {}
    errou_total = errou_percebeu = errou_acertou = 0

    print(f"{'foto':40} {'esperado':20} {'IA':20} {'conf.':>5}  {'nível':13}")
    for caminho in fotos:
        try:
            caso = caso_da_pasta(caminho.parent.name)
        except ValueError as e:
            ignoradas.setdefault(caminho.parent.name, str(e))
            continue
        try:
            ia = classificador.classificar(imagem.para_base64_jpeg(imagem.abrir(caminho.read_bytes()).imagem), caso.informada)
        except ErroIA as e:
            erros.append(f"{caminho.name}: {e}")
            continue

        visto = o_que_a_ia_viu(ia)
        if caso.morador_errou:
            percebeu = not ia.categoria_confere
            acertou = visto == caso.esperado and percebeu
            errou_total += 1
            errou_percebeu += percebeu
            errou_acertou += acertou
            rotulo = f"{caso.esperado} (disse {caso.informada.value})"
        else:
            acertou = visto == caso.esperado
            total[caso.esperado] += 1
            acertos[caso.esperado] += acertou
            rotulo = caso.esperado
        marca = "ok" if acertou else "ERRO"
        print(f"{caminho.name[:40]:40} {rotulo[:20]:20} {visto:20} {ia.confianca:5.0%}  {ia.nivel.value:13} {marca}")

    if total:
        print("\nAcerto por categoria:")
        for cat in sorted(total):
            print(f"  {cat:20} {acertos[cat]}/{total[cat]}")
        print(f"  {'TOTAL':20} {sum(acertos.values())}/{sum(total.values())}")
    if errou_total:
        print("\nMorador escolheu a categoria errada:")
        print(f"  {'IA percebeu':20} {errou_percebeu}/{errou_total}   (avisou que a categoria não confere)")
        print(f"  {'IA acertou tudo':20} {errou_acertou}/{errou_total}   (percebeu e disse o que a foto mostra)")
    if ignoradas:
        print("\nPastas ignoradas (confira o nome):")
        print("\n".join(f"  {nome}: {motivo}" for nome, motivo in ignoradas.items()))
    if erros:
        print("\nFotos que a IA não conseguiu analisar:")
        print("\n".join(f"  {e}" for e in erros))

    return {
        "acertos": dict(acertos), "total": dict(total),
        "morador_errou": {"total": errou_total, "percebeu": errou_percebeu, "acertou": errou_acertou},
        "ignoradas": ignoradas, "erros": erros,
    }


if __name__ == "__main__":
    main(Path(sys.argv[1] if len(sys.argv) > 1 else "fotos_teste"))
