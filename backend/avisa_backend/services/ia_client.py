"""Chama a API da IA (pasta ia/). O app passa a falar só com o backend."""

from dataclasses import dataclass

import httpx

NIVEIS = {"I": 1, "II": 2, "III": 3}


@dataclass
class Analise:
    decisao: str                    # confirmado_ia | precisa_vizinhos | rejeitado
    motivo: str
    categoria: str | None = None    # o que a IA viu
    nivel: int | None = None
    confianca: float | None = None


class ClienteIA:
    def __init__(self, url: str):
        self.url = url.rstrip("/")

    def analisar(
        self, fotos: list[bytes], categoria: str, local: tuple[float, float] | None, id_relato: str
    ) -> Analise:
        campos = {"categoria": categoria, "id_relato": id_relato}
        if local:
            campos["lat"], campos["lon"] = str(local[0]), str(local[1])
        arquivos = [("fotos", (f"foto{i}.jpg", foto, "image/jpeg")) for i, foto in enumerate(fotos, 1)]
        try:
            resposta = httpx.post(f"{self.url}/analisar", data=campos, files=arquivos, timeout=60)
            resposta.raise_for_status()
            corpo = resposta.json()
        except (httpx.HTTPError, ValueError):
            # IA fora do ar: segue para os vizinhos, a demo não trava.
            return Analise("precisa_vizinhos", "IA indisponível; o relato segue para confirmação dos vizinhos.")
        ia = corpo.get("ia") or {}
        return Analise(
            decisao=corpo["decisao"],
            motivo=corpo["motivo"],
            categoria=ia.get("categoria"),
            nivel=NIVEIS.get(ia.get("nivel")),
            confianca=ia.get("confianca"),
        )
