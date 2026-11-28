import pytest

import avaliar
from avisa_ia.schema import Categoria, Veracidade
from conftest import classificacao, foto_jpeg


class ClassificadorPorFoto:
    """Responde conforme o nome do arquivo e guarda a categoria que recebeu."""

    def __init__(self, respostas):
        self.respostas = respostas  # nome do arquivo -> ClassificacaoIA
        self.recebidas = {}
        self._fila = []

    def classificar(self, imagem_b64, categoria_informada):
        nome = self._fila.pop(0)
        self.recebidas[nome] = categoria_informada
        return self.respostas[nome]


def montar(tmp_path, arquivos):
    """arquivos: caminho relativo -> ClassificacaoIA. Cria as fotos e o classificador."""
    for i, rel in enumerate(arquivos):
        destino = tmp_path / rel
        destino.parent.mkdir(parents=True, exist_ok=True)
        destino.write_bytes(foto_jpeg(semente=i))
    falso = ClassificadorPorFoto({rel.split("/")[-1]: r for rel, r in arquivos.items()})
    # main percorre as fotos em ordem de caminho; a fila segue a mesma ordem.
    falso._fila = [p.name for p in sorted(tmp_path.rglob("*.jpg"))]
    return falso


@pytest.mark.parametrize("nome, esperado, informada, errou", [
    ("buraco", "buraco", Categoria.BURACO, False),
    ("outro", "outro", Categoria.BURACO, False),
    ("falsa", "falsa", Categoria.BURACO, False),
    ("esgoto__disse_buraco", "esgoto", Categoria.BURACO, True),
    ("outro__disse_desmatamento", "outro", Categoria.DESMATAMENTO, True),
])
def test_caso_da_pasta(nome, esperado, informada, errou):
    caso = avaliar.caso_da_pasta(nome)
    assert (caso.esperado, caso.informada, caso.morador_errou) == (esperado, informada, errou)


@pytest.mark.parametrize("nome", ["lixo__disse_buraco", "esgoto__disse_outro", "esgoto__disse_esgoto", "fotos"])
def test_caso_da_pasta_invalido(nome):
    with pytest.raises(ValueError):
        avaliar.caso_da_pasta(nome)


def test_morador_errou_manda_categoria_errada_e_conta_a_parte(tmp_path):
    falso = montar(tmp_path, {
        "buraco/b1.jpg": classificacao(),
        # IA percebeu: disse esgoto e que a categoria não confere.
        "morador_errou/esgoto__disse_buraco/e1.jpg": classificacao(categoria=Categoria.ESGOTO, categoria_confere=False),
        # IA foi na onda do morador: disse buraco.
        "morador_errou/esgoto__disse_buraco/e2.jpg": classificacao(categoria=Categoria.BURACO, categoria_confere=True),
        # IA disse a categoria certa mas não avisou que o morador errou.
        "morador_errou/esgoto__disse_buraco/e3.jpg": classificacao(categoria=Categoria.ESGOTO, categoria_confere=True),
    })

    resumo = avaliar.main(tmp_path, falso)

    assert falso.recebidas["e1.jpg"] == Categoria.BURACO
    assert resumo["total"] == {"buraco": 1}
    assert resumo["acertos"] == {"buraco": 1}
    assert resumo["morador_errou"] == {"total": 3, "percebeu": 1, "acertou": 1}


def test_pasta_com_nome_errado_e_ignorada(tmp_path, capsys):
    falso = montar(tmp_path, {
        "falsa/f1.jpg": classificacao(veracidade=Veracidade.FALSA),
        "morador_errou/lixo__disse_buraco/x.jpg": classificacao(),
    })
    falso._fila = ["f1.jpg"]

    resumo = avaliar.main(tmp_path, falso)

    assert resumo["acertos"] == {"falsa": 1}
    assert "lixo__disse_buraco" in resumo["ignoradas"]
    assert "Pastas ignoradas" in capsys.readouterr().out
