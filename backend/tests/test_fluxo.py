"""Testa DAOs, services e views com banco temporário e IA falsa.

Rodar (dentro de backend/):  python -m unittest discover -s tests -t .
"""

import json
import tempfile
import unittest
from datetime import date
from pathlib import Path

from avisa_backend.config import Config
from avisa_backend.dao import SQLiteReferenciaDAO, SQLiteRelatoDAO, SQLiteSessaoDAO, SQLiteUsuarioDAO
from avisa_backend.database.conexao import conectar, criar_tabelas
from avisa_backend.erros import ErroNegocio
from avisa_backend.models import Categoria, Status
from avisa_backend.services.auth_service import AuthService
from avisa_backend.services.ia_client import Analise
from avisa_backend.services.painel_service import PainelService
from avisa_backend.services.relato_service import RelatoService
from avisa_backend.views import painel_view
from seed import BASE, carregar_base

# CPFs de teste: só os dígitos verificadores são válidos.
CPFS = ["111.444.777-35", "529.982.247-25", "123.456.789-09", "935.411.347-80"]


class IAFalsa:
    decisao = "precisa_vizinhos"

    def analisar(self, fotos, categoria, local, id_relato):
        return Analise(self.decisao, "motivo de teste", categoria, 2, 0.7)


class Fluxo(unittest.TestCase):
    def setUp(self):
        pasta = tempfile.TemporaryDirectory()
        self.addCleanup(pasta.cleanup)
        self.config = Config(banco=Path(pasta.name) / "t.db", pasta_fotos=Path(pasta.name) / "fotos", segredo="teste")
        criar_tabelas(self.config.banco)
        self.db = conectar(self.config.banco)
        self.addCleanup(self.db.close)  # fecha antes de apagar a pasta
        self.base = json.loads(BASE.read_text(encoding="utf-8"))
        carregar_base(self.db, self.base)
        relatos, referencias = SQLiteRelatoDAO(self.db), SQLiteReferenciaDAO(self.db)
        self.ia = IAFalsa()
        self.auth = AuthService(self.db, SQLiteUsuarioDAO(self.db), SQLiteSessaoDAO(self.db), self.config)
        self.servico = RelatoService(self.db, relatos, referencias, self.ia, self.config)
        self.painel = PainelService(self.db, relatos, referencias)

    def pessoa(self, i):
        return self.auth.registrar(f"Pessoa {i}", f"p{i}@exemplo.test", CPFS[i], "senha1234")

    def relato(self, usuario):
        return self.servico.criar(usuario, Categoria.BURACO, [b"foto"], -23.6038, -46.919, -46.919)[0]

    def assertStatus(self, status, funcao, *args):
        with self.assertRaises(ErroNegocio) as erro:
            funcao(*args)
        self.assertEqual(erro.exception.status, status)

    def test_cadastro_login_e_repetidos(self):
        usuario, token = self.pessoa(0)
        self.assertEqual(self.auth.usuario_do_token(token).id, usuario.id)
        self.assertEqual(self.auth.entrar("P0@exemplo.test", "senha1234")[0].id, usuario.id)
        self.assertNotIn("11144477735", usuario.cpf_hmac)
        self.assertStatus(401, self.auth.entrar, "p0@exemplo.test", "errada123")
        self.assertStatus(401, self.auth.entrar, "ninguem@exemplo.test", "senha1234")
        self.assertStatus(409, self.auth.registrar, "X", "outro@exemplo.test", CPFS[0], "senha1234")
        self.assertStatus(422, self.auth.registrar, "X", "x@exemplo.test", "111.111.111-11", "senha1234")
        self.assertStatus(401, self.auth.usuario_do_token, "token-inventado")

    def test_vizinhos_confirmam(self):
        autor, *vizinhos = [self.pessoa(i)[0] for i in range(4)]
        relato = self.relato(autor)
        self.assertEqual(relato.status, Status.AGUARDANDO)
        self.assertEqual(relato.bairro, "Centro")
        self.assertNotIn(relato.id, [r.id for r, _ in self.servico.tasks(autor, -23.6038, -46.919)])
        self.assertIn(relato.id, [r.id for r, _ in self.servico.tasks(vizinhos[0], -23.6038, -46.919)])
        self.assertStatus(403, self.servico.confirmar, autor, relato.id, b"f")

        self.servico.confirmar(vizinhos[0], relato.id, b"f")
        self.assertStatus(409, self.servico.confirmar, vizinhos[0], relato.id, b"f")
        self.servico.confirmar(vizinhos[1], relato.id, b"f")
        final = self.servico.confirmar(vizinhos[2], relato.id, b"f")
        self.assertEqual((final.status, final.validado_por, final.confirmacoes), (Status.CONFIRMADO, "vizinhos", 3))
        self.assertEqual(self.servico.pontos(autor), 1)
        self.assertEqual(self.servico.pontos(vizinhos[0]), 1)

    def test_rejeitado_nao_da_ponto_nem_protocolo(self):
        autor = self.pessoa(0)[0]
        self.ia.decisao = "rejeitado"
        relato = self.relato(autor)
        self.assertIsNone(relato.protocolo)
        self.assertEqual(self.servico.pontos(autor), 0)

    def test_painel_resolve_e_mantem_formato_do_dashboard(self):
        autor = self.pessoa(0)[0]
        self.ia.decisao = "confirmado_ia"
        relato = self.relato(autor)
        self.assertStatus(409, self.painel.mudar_status, relato.id, Status.AGUARDANDO)
        self.assertEqual(self.painel.mudar_status(relato.id, Status.RESOLVIDO).resolvido_em, date.today().isoformat())

        saida = painel_view.base(*self.painel.base(), hoje=date.today())
        self.assertEqual(saida.keys(), self.base.keys())
        self.assertEqual(saida["relatos"][0].keys(), self.base["relatos"][0].keys())
        self.assertEqual(len(saida["relatos"]), len(self.base["relatos"]) + 1)
        self.assertEqual(saida["chuva_mensal"], self.base["chuva_mensal"])
        self.assertEqual(saida["previsao_chuva"], self.base["previsao_chuva"])


if __name__ == "__main__":
    unittest.main()
