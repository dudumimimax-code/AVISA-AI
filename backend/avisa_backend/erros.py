"""Erro de regra de negócio. O main.py transforma em resposta HTTP com `detail`."""


class ErroNegocio(Exception):
    def __init__(self, status: int, mensagem: str):
        super().__init__(mensagem)
        self.status = status
        self.mensagem = mensagem  # em português: o app mostra este texto na tela
