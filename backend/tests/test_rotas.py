"""Testa as rotas HTTP como o app e o dashboard chamam. A IA fica desligada de propósito."""

import json
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

from avisa_backend.config import Config
from avisa_backend.database.conexao import conectar
from avisa_backend.main import criar_app
from seed import BASE, EMAIL_SECRETARIA, carregar_base
from avisa_backend.dao import SQLiteUsuarioDAO
from avisa_backend.models import Papel, Usuario
from avisa_backend.services import seguranca

CPFS = ["111.444.777-35", "529.982.247-25", "123.456.789-09", "935.411.347-80"]
LOCAL = {"lat": "-23.6038", "lng": "-46.919", "lon": "-46.919"}
FOTO = {"foto": ("f.jpg", b"foto de teste", "image/jpeg")}
SENHA = "senha1234"  # valor de teste


class Rotas(unittest.TestCase):
    def setUp(self):
        pasta = tempfile.TemporaryDirectory()
        self.addCleanup(pasta.cleanup)
        config = Config(
            banco=Path(pasta.name) / "t.db", pasta_fotos=Path(pasta.name) / "fotos",
            url_ia="http://127.0.0.1:9", segredo="teste",  # porta sem ninguém ouvindo
        )
        self.api = TestClient(criar_app(config))
        db = conectar(config.banco)
        try:
            carregar_base(db, json.loads(BASE.read_text(encoding="utf-8")))
            with db:
                SQLiteUsuarioDAO(db).inserir(Usuario(
                    "Secretaria", EMAIL_SECRETARIA,
                    senha_hash=seguranca.gerar_hash_senha(SENHA), papel=Papel.SECRETARIA,
                ))
        finally:
            db.close()

    def entrar(self, email):
        r = self.api.post("/auth/login", json={"email": email, "senha": SENHA})
        self.assertEqual(r.status_code, 200, r.text)
        return {"Authorization": f"Bearer {r.json()['token']}"}

    def cadastrar(self, i):
        dados = {"nome": f"Pessoa {i}", "email": f"p{i}@exemplo.test", "cpf": CPFS[i], "senha": SENHA}
        r = self.api.post("/auth/registro", json=dados)
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(
            set(r.json()), {"id", "nome", "email", "foto", "token", "cpf_cadastrado"}
        )
        return {"Authorization": f"Bearer {r.json()['token']}"}

    def test_fluxo_do_relato_ate_o_painel(self):
        autor, *vizinhos = [self.cadastrar(i) for i in range(4)]

        r = self.api.post("/relatos", headers=autor, files=FOTO, data={"categoria": "buraco", **LOCAL})
        self.assertEqual(r.status_code, 200, r.text)
        relato = r.json()
        self.assertEqual((relato["decisao"], relato["status"]), ("precisa_vizinhos", "aguardando_confirmacao"))
        self.assertIsNone(relato["ia"])
        self.assertTrue(relato["protocolo"].startswith("COTIA-"))

        tasks = self.api.get("/tasks", headers=vizinhos[0], params={"lat": -23.6038, "lng": -46.919}).json()
        self.assertIn(relato["id"], [t["id"] for t in tasks])

        caminho = f"/relatos/{relato['id']}/confirmacoes"
        for vizinho in vizinhos:
            c = self.api.post(caminho, headers=vizinho, files=FOTO)
            self.assertEqual(c.status_code, 200, c.text)
        self.assertEqual(c.json()["relato"], {"id": relato["id"], "status": "confirmado", "confirmacoes": 3})
        pontos = {"total": 1, "meta": 5, "cesta_liberada": False}
        self.assertEqual(self.api.get("/pontos/me", headers=autor).json(), pontos)

        secretaria = self.entrar(EMAIL_SECRETARIA)
        status = f"/painel/relatos/{relato['id']}/status"
        r = self.api.patch(status, headers=secretaria, json={"status": "resolvido"})
        self.assertEqual(r.status_code, 200, r.text)
        base = self.api.get("/painel/base", headers=secretaria).json()
        self.assertEqual(base["relatos"][-1]["status"], "resolvido")

        resolvidos = self.api.get(
            "/tasks", headers=autor, params={"status": "resolvido", "lat": -23.6038, "lng": -46.919}
        ).json()
        self.assertIn(relato["id"], [t["id"] for t in resolvidos])

    def test_acessos_e_erros(self):
        self.assertEqual(self.api.get("/pontos/me").status_code, 401)
        self.assertEqual(self.api.get("/tasks", headers={"Authorization": "Bearer x"}).status_code, 401)
        cidadao = self.cadastrar(0)
        self.assertEqual(self.api.get("/painel/base", headers=cidadao).status_code, 403)
        self.assertEqual(self.api.post("/auth/google", json={"id_token": "x"}).status_code, 501)
        self.assertEqual(
            self.api.post("/usuarios/me/cpf", headers=cidadao, json={"cpf": CPFS[0]}).status_code, 204
        )

        # Erros vêm com texto em `detail`, e a validação não devolve o que foi enviado.
        r = self.api.post("/auth/registro", json={"senha": "segredo-que-nao-volta1"})
        self.assertEqual(r.status_code, 422)
        self.assertIsInstance(r.json()["detail"], str)
        self.assertNotIn("segredo-que-nao-volta1", r.text)

        for dados, arquivos in [
            ({"categoria": "outro"}, FOTO),
            ({"categoria": "buraco"}, {"foto": ("f.jpg", b"", "image/jpeg")}),
        ]:
            r = self.api.post("/relatos", headers=cidadao, data=dados, files=arquivos)
            self.assertIn(r.status_code, (400, 422), r.text)
            self.assertIsInstance(r.json()["detail"], str)

    def test_cors_libera_app_e_dashboard(self):
        for origem in ("http://localhost:5173", "http://localhost:5180"):
            r = self.api.options(
                "/tasks", headers={"Origin": origem, "Access-Control-Request-Method": "GET"}
            )
            self.assertEqual(r.headers.get("access-control-allow-origin"), origem)


if __name__ == "__main__":
    unittest.main()
