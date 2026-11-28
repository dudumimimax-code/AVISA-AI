from dataclasses import dataclass
from enum import Enum


class Papel(str, Enum):
    CIDADAO = "cidadao"        # app
    SECRETARIA = "secretaria"  # dashboard


@dataclass
class Usuario:
    nome: str
    email: str
    id: int | None = None
    senha_hash: str | None = None
    cpf_hmac: str | None = None
    google_sub: str | None = None
    papel: Papel = Papel.CIDADAO

    @property
    def cpf_cadastrado(self) -> bool:
        return self.cpf_hmac is not None
