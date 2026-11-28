"""Mede quantas fotos a IA acerta, usando a base de teste da Maria.

Organize as fotos assim (o nome da pasta é a resposta certa):

    fotos_teste/
      buraco/              *.jpg
      descarte_irregular/  *.jpg
      esgoto/              *.jpg
      desmatamento/        *.jpg
      outro/               *.jpg   (fotos fora do tema)
      falsa/               *.jpg   (prints, fotos da internet; a IA deve marcar como falsa)

Rodar:  python avaliar.py fotos_teste
Cada foto é uma chamada paga à API do Claude.
"""

import sys
from collections import Counter
from pathlib import Path

from avisa_ia import imagem
from avisa_ia.classificador import ClassificadorClaude, ErroIA
from avisa_ia.schema import Categoria, Veracidade

EXTENSOES = {".jpg", ".jpeg", ".png", ".webp"}


def main(pasta: Path) -> None:
    fotos = sorted(p for p in pasta.rglob("*") if p.suffix.lower() in EXTENSOES)
    if not fotos:
        sys.exit(f"Nenhuma foto encontrada em {pasta}")

    classificador = ClassificadorClaude()
    acertos, total, erros = Counter(), Counter(), []
    print(f"{'foto':40} {'esperado':20} {'IA':20} {'conf.':>5}  nível")
    for caminho in fotos:
        esperado = caminho.parent.name
        informada = Categoria(esperado) if esperado in Categoria._value2member_map_ else Categoria.BURACO
        try:
            ia = classificador.classificar(imagem.para_base64_jpeg(imagem.abrir(caminho.read_bytes()).imagem), informada)
        except ErroIA as e:
            erros.append(f"{caminho.name}: {e}")
            continue
        visto = "falsa" if ia.veracidade == Veracidade.FALSA else ia.categoria.value
        total[esperado] += 1
        acertos[esperado] += visto == esperado
        marca = "ok" if visto == esperado else "ERRO"
        print(f"{caminho.name[:40]:40} {esperado:20} {visto:20} {ia.confianca:5.0%}  {ia.nivel.value:13} {marca}")

    print("\nAcerto por categoria:")
    for cat in sorted(total):
        print(f"  {cat:20} {acertos[cat]}/{total[cat]}")
    print(f"  {'TOTAL':20} {sum(acertos.values())}/{sum(total.values())}")
    if erros:
        print("\nFotos que a IA não conseguiu analisar:")
        print("\n".join(f"  {e}" for e in erros))


if __name__ == "__main__":
    main(Path(sys.argv[1] if len(sys.argv) > 1 else "fotos_teste"))
