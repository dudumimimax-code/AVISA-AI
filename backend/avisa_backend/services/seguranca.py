"""Senha (argon2id), CPF (HMAC) e token de sessão. Ver app/avisa-app/docs/CONTRATO_AUTH.md."""

import hashlib
import hmac
import re
import secrets

from argon2 import PasswordHasher
from argon2.exceptions import Argon2Error, InvalidHashError

_hasher = PasswordHasher()
# Usado quando o e-mail não existe, para o login demorar o mesmo nos dois casos.
_HASH_FALSO = _hasher.hash(secrets.token_hex(16))


def gerar_hash_senha(senha: str) -> str:
    return _hasher.hash(senha)


def conferir_senha(senha: str, senha_hash: str | None) -> bool:
    try:
        _hasher.verify(senha_hash or _HASH_FALSO, senha)
    except (Argon2Error, InvalidHashError):
        return False
    return senha_hash is not None


def senha_forte(senha: str) -> bool:
    return len(senha) >= 8 and any(c.isalpha() for c in senha) and any(c.isdigit() for c in senha)


def email_valido(email: str) -> bool:
    return re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]{2,}", email) is not None


def so_digitos(texto: str) -> str:
    return re.sub(r"\D", "", texto)


def cpf_valido(cpf: str) -> bool:
    d = so_digitos(cpf)
    if len(d) != 11 or d == d[0] * 11:
        return False
    for n in (9, 10):
        resto = sum(int(d[i]) * (n + 1 - i) for i in range(n)) * 10 % 11
        if resto % 10 != int(d[n]):
            return False
    return True


def hmac_cpf(cpf: str, segredo: str) -> str:
    return hmac.new(segredo.encode(), so_digitos(cpf).encode(), hashlib.sha256).hexdigest()


def novo_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    """O banco guarda só o hash: um vazamento não entrega sessões abertas."""
    return hashlib.sha256(token.encode()).hexdigest()
