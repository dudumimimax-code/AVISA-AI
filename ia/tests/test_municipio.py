"""Só relatos de dentro de Cotia passam (limite do IBGE)."""

from datetime import timedelta

from avisa_ia import municipio
from avisa_ia.antifraude import RegistroHashes
from avisa_ia.pipeline import Analisador
from avisa_ia.schema import Categoria, Decisao
from conftest import COTIA, ClassificadorFalso, classificacao, exif_com, foto_jpeg

OSASCO = (-23.532, -46.792)
BARUERI = (-23.511, -46.876)
GRANJA_VIANA = (-23.59, -46.84)


def test_pontos_dentro_e_fora():
    assert municipio.dentro(*COTIA)
    assert municipio.dentro(*GRANJA_VIANA)
    assert not municipio.dentro(*OSASCO)
    assert not municipio.dentro(*BARUERI)


def _analisar(local, gps_foto, agora):
    falso = ClassificadorFalso(classificacao())
    fotos = [foto_jpeg(s, exif=exif_com(data=agora + timedelta(minutes=s - 50), gps=gps_foto)) for s in (50, 51, 52)]
    return Analisador(falso, RegistroHashes()).analisar(fotos, Categoria.BURACO, local, "t1", agora), falso


def test_relato_em_osasco_e_recusado_sem_chamar_a_ia(agora):
    r, falso = _analisar(OSASCO, OSASCO, agora)
    assert r.decisao == Decisao.REJEITADO
    assert "fora de Cotia" in r.motivo
    assert falso.chamadas == 0


def test_relato_dentro_de_cotia_segue(agora):
    r, _ = _analisar(COTIA, COTIA, agora)
    assert r.decisao != Decisao.REJEITADO


def test_celular_em_cotia_basta(agora):
    # GPS da foto pode vir errado ou de outro lugar; o celular dentro de Cotia não é recusado aqui
    r, _ = _analisar(COTIA, None, agora)
    assert r.decisao != Decisao.REJEITADO
