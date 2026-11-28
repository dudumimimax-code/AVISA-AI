"""MODEL: as entidades do domínio. Não sabem nada de banco nem de HTTP."""

from .bairro import Bairro, ChuvaMensal
from .relato import Categoria, Relato, Status
from .usuario import Papel, Usuario

__all__ = ["Bairro", "ChuvaMensal", "Categoria", "Relato", "Status", "Papel", "Usuario"]
