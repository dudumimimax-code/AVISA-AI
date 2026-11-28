import sqlite3
from datetime import datetime, timedelta, timezone

from ..config import Config
from ..dao import SessaoDAO, UsuarioDAO
from ..erros import ErroNegocio
from ..models import Usuario
from . import seguranca

CPF_REPETIDO = "Este CPF já está cadastrado em outra conta."
EMAIL_REPETIDO = "Este e-mail já tem cadastro. Tente entrar."


def _agora() -> datetime:
    return datetime.now(timezone.utc)


class AuthService:
    def __init__(self, conexao: sqlite3.Connection, usuarios: UsuarioDAO, sessoes: SessaoDAO, config: Config):
        self.db, self.usuarios, self.sessoes, self.config = conexao, usuarios, sessoes, config

    def registrar(self, nome: str, email: str, cpf: str, senha: str) -> tuple[Usuario, str]:
        nome, email = nome.strip(), email.strip().lower()
        if not nome:
            raise ErroNegocio(422, "Informe seu nome.")
        if not seguranca.email_valido(email):
            raise ErroNegocio(422, "E-mail inválido.")
        if not seguranca.senha_forte(senha):
            raise ErroNegocio(422, "A senha precisa de 8 caracteres, uma letra e um número.")
        cpf_hmac = self._hmac(cpf)
        if self.usuarios.por_email(email):
            raise ErroNegocio(409, EMAIL_REPETIDO)
        if self.usuarios.por_cpf(cpf_hmac):
            raise ErroNegocio(409, CPF_REPETIDO)
        try:
            with self.db:
                usuario = self.usuarios.inserir(
                    Usuario(nome, email, senha_hash=seguranca.gerar_hash_senha(senha), cpf_hmac=cpf_hmac)
                )
                return usuario, self._abrir_sessao(usuario)
        except sqlite3.IntegrityError:  # dois cadastros iguais ao mesmo tempo
            raise ErroNegocio(409, "E-mail ou CPF já cadastrado.") from None

    def entrar(self, email: str, senha: str) -> tuple[Usuario, str]:
        # TODO: limite de tentativas por IP e por e-mail (CONTRATO_AUTH.md).
        usuario = self.usuarios.por_email(email.strip().lower())
        if not seguranca.conferir_senha(senha, usuario.senha_hash if usuario else None):
            raise ErroNegocio(401, "E-mail ou senha incorretos.")
        with self.db:
            return usuario, self._abrir_sessao(usuario)

    def entrar_com_google(self, id_token: str) -> tuple[Usuario, str]:
        # TODO: validar o id_token com google-auth (aud, iss, exp, email_verified) e usar o `sub`.
        raise ErroNegocio(501, "Login com Google ainda não disponível.")

    def definir_cpf(self, usuario: Usuario, cpf: str) -> None:
        cpf_hmac = self._hmac(cpf)
        if usuario.cpf_cadastrado and usuario.cpf_hmac != cpf_hmac:
            raise ErroNegocio(409, "Sua conta já tem um CPF cadastrado.")
        dono = self.usuarios.por_cpf(cpf_hmac)
        if dono and dono.id != usuario.id:
            raise ErroNegocio(409, CPF_REPETIDO)
        with self.db:
            self.usuarios.definir_cpf(usuario.id, cpf_hmac)

    def usuario_do_token(self, token: str) -> Usuario:
        usuario_id = self.sessoes.usuario_id(seguranca.hash_token(token), _agora())
        usuario = self.usuarios.por_id(usuario_id) if usuario_id else None
        if not usuario:
            raise ErroNegocio(401, "Sessão inválida ou vencida. Entre novamente.")
        return usuario

    def _hmac(self, cpf: str) -> str:
        if not seguranca.cpf_valido(cpf):
            raise ErroNegocio(422, "CPF inválido. Confira os números.")
        return seguranca.hmac_cpf(cpf, self.config.segredo)

    def _abrir_sessao(self, usuario: Usuario) -> str:
        token = seguranca.novo_token()
        validade = _agora() + timedelta(days=self.config.dias_sessao)
        self.sessoes.inserir(seguranca.hash_token(token), usuario.id, validade)
        return token
