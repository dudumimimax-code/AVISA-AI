# Contrato de autenticação e cadastro (front ↔ back)

Para: Carlos / Maria / quem fizer o backend.
Objetivo: cada conta é uma pessoa real e a cesta básica não pode ser fraudada.

**Regra de ouro: o front nunca decide quem é real. O backend decide.**
Tudo que roda no celular pode ser alterado, então toda validação do app (CPF, senha, e-mail) precisa ser repetida aqui.

## Formas de acesso

1. **Criar conta:** nome, e-mail, CPF e senha.
2. **Entrar:** e-mail e senha.
3. **Google:** o app envia um `id_token`. A conta nasce sem CPF (`cpf_cadastrado: false`) e o app pede o CPF em seguida.

Em todos os casos o backend devolve **a sua própria sessão** (`token`). As chamadas seguintes levam `Authorization: Bearer <token>`.
Formato comum de resposta dos três endpoints de acesso:
```json
{ "id": "123", "nome": "Maria Silva", "email": "maria@email.com", "foto": null, "token": "<sessão>", "cpf_cadastrado": true }
```

## Endpoints

### `POST /auth/registro`  (público)
```json
{ "nome": "Maria Silva", "email": "maria@email.com", "cpf": "529.982.247-25", "senha": "minhaSenha123" }
```
O app envia o CPF com pontos e traço; remova a formatação. Resposta 200: formato comum, com `cpf_cadastrado: true`.

| Status | Quando |
|---|---|
| `409` | E-mail já cadastrado, ou CPF já cadastrado em outra conta |
| `422` | CPF com dígitos inválidos, e-mail inválido ou senha fraca |

Mensagem em `detail` ou `message`: o app mostra o texto na tela, então escreva em português e claro.

### `POST /auth/login`  (público)
```json
{ "email": "maria@email.com", "senha": "minhaSenha123" }
```
Resposta 200: formato comum. Erro `401` com **a mesma mensagem** para e-mail inexistente e senha errada ("E-mail ou senha incorretos."), para não revelar quais e-mails existem.

### `POST /auth/google`  (público)
```json
{ "id_token": "eyJhbGciOi..." }
```
Verifique com a biblioteca oficial (ex.: `google-auth` em Python): assinatura, `aud` igual ao Client ID, `iss`, `exp` e `email_verified = true`.
Identificador único: o campo `sub` (não o e-mail).
Se já existir conta por e-mail e senha com o mesmo e-mail **verificado** pelo Google, vincule à mesma conta em vez de criar outra.
Resposta 200: formato comum. `cpf_cadastrado` é `false` para conta nova. Erro `401` se o token do Google for inválido.

### `POST /usuarios/me/cpf`  (com token)
Usado só por quem entrou com Google. Corpo `{ "cpf": "52998224725" }`. Resposta 200 (corpo livre, o app só olha o status).
Erros: `422` dígitos inválidos, `409` CPF já usado em outra conta.

### Demais endpoints
`POST /relatos`, `GET /tasks`, `POST /relatos/{id}/confirmacoes`, `GET /pontos/me`. Veja o README.
Todos exigem o token e **não recebem `usuario_id`**: o usuário é o dono do token.

## Regras de segurança (obrigatórias)

- [ ] **Senha:** guardar só hash com **argon2id** (ou bcrypt). Nunca em texto puro nem em log. Exigir 8+ caracteres, letra e número (o app já checa).
- [ ] **CPF:** guardar um **HMAC-SHA256 com segredo do servidor**, não um hash simples (CPF tem poucos valores possíveis e é fácil de reverter). Nunca em log.
- [ ] Restrições únicas no banco: **e-mail**, **CPF** e **`sub` do Google**.
- [ ] **Limite de tentativas** no login e no registro (ex.: 5 por minuto por IP e por e-mail) contra força bruta.
- [ ] **Pontos calculados só no backend.** O app apenas exibe.
- [ ] Um usuário não confirma o próprio relato nem o mesmo relato duas vezes. Limite de relatos por dia por conta.
- [ ] **HTTPS** fora do desenvolvimento (a senha trafega no corpo da requisição).
- [ ] Sessão com validade (ex.: 7 dias). Se vencer, responder `401` e o app faz logout sozinho.

## Recomendação: confirmar o e-mail

Sem isso, qualquer pessoa cria conta com um e-mail que não é dela. Envie um link de confirmação e só libere
pontos/cesta depois de confirmado. Não está no app ainda; se o grupo quiser, o front ganha uma tela "Confirme seu e-mail".

## O que isto NÃO garante (honestidade para o pitch)

Validar os dígitos do CPF e impedir duplicidade **reduz** contas falsas, mas não prova que o CPF pertence a quem digitou:
alguém pode usar o CPF de outra pessoa. A verificação oficial seria o login gov.br, que exige credenciamento e fica como próximo passo
com a prefeitura. As defesas em camadas (antifraude de foto, validação por volume de confirmações, limites por conta) completam a proteção.

## LGPD

- Colete só o necessário: nome, e-mail, CPF e senha (hash).
- Informe a finalidade ao usuário (o app já avisa no campo do CPF).
- Defina o controlador dos dados (a prefeitura?) e por quanto tempo guardam.
