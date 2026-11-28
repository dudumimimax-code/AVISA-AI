# Contrato de relatos, tasks e pontos (front ↔ back)

Para quem fizer o backend. Login e cadastro estão em [CONTRATO_AUTH.md](CONTRATO_AUTH.md).

## Como ligar cada parte

No `.env` do app, use `VITE_API_MODE=hibrido` e acrescente o grupo em `VITE_API_REAL` quando as rotas dele estiverem prontas.

| Grupo | Rotas | Estado |
|---|---|---|
| `relato` | `POST /analisar` (provisória) | pronta na API da IA |
| `auth` | `POST /auth/registro`, `/auth/login`, `/auth/google`, `/usuarios/me/cpf` | falta |
| `tasks` | `GET /tasks`, `POST /relatos/{id}/confirmacoes` | falta |
| `resolvidos` | `GET /tasks?status=resolvido` | falta |
| `pontos` | `GET /pontos/me` | falta |

- Ligue `auth` antes (ou junto) de `tasks` e `pontos`: sem ele o app manda um token falso (`mock-...`), e um `401` faz logout.
- Enquanto `tasks` é mock, relatos reais não aparecem na lista de tasks.
- Enquanto `pontos` é mock, o app soma os pontos no próprio navegador.
- Com tudo pronto, use `VITE_API_MODE=http`.

Todas as rotas, menos as públicas de login, recebem `Authorization: Bearer <token>`. **O usuário é o dono do token**; o app não envia `usuario_id`.
Erros: status HTTP com a mensagem em `detail` ou `message`, em português (o app mostra o texto do envio de relato, login e lista de tasks).

## Enviar relato

Hoje: `POST /analisar`, direto na IA (formato em [ia/README.md](../../../ia/README.md)).
Com backend: `POST /relatos`; troque o caminho em `ENDPOINTS.criarRelato` (`src/config.js`).

Entrada (`multipart/form-data`):

| Campo | Observação |
|---|---|
| `fotos` | de 1 a 5 arquivos, repetindo o campo, na ordem: de longe, de perto, com escala, outros ângulos. O app exige pelo menos 3 |
| `categoria` | `buraco`, `descarte_irregular`, `esgoto`, `desmatamento` |
| `lat`, `lng` | quando houver localização |
| `lon` | mesmo valor de `lng` (nome que a IA lê); **ausente** se a posição for só aproximada |
| `cep` | quando houver |
| `id_relato` | gerado pelo app; o antifraude usa para foto repetida |

Resposta (o backend pode repassar o JSON da IA e acrescentar `id` e `protocolo`):

```json
{
  "id": "abc123",
  "protocolo": "COTIA-2026-000001",
  "decisao": "precisa_vizinhos",
  "motivo": "Vizinhos precisam confirmar: ...",
  "ia": { "categoria": "buraco", "nivel": "II", "confianca": 0.72, "foto_principal": 2 }
}
```

`ia.foto_principal` (a partir de 1) é a foto que o app mostra no resultado. Se o backend devolver `foto_url`, ela tem prioridade.

`decisao`: `confirmado_ia`, `precisa_vizinhos` ou `rejeitado`. `ia` pode ser `null`. Se mandar `status` (`confirmado`, `aguardando_confirmacao`, `rejeitado`), ele tem prioridade sobre `decisao`.

## Listar tasks

`GET /tasks?lat=-23.60&lng=-46.91` → lista (ou `{ "tasks": [...] }`). Devolva só o que este usuário ainda pode confirmar.

```json
[{
  "id": "abc123", "categoria": "buraco", "nivel": "II", "status": "aguardando_confirmacao",
  "confirmacoes": 1, "confirmacoes_necessarias": 3,
  "endereco": "Rua das Acácias, 120", "distancia_m": 180
}]
```

## Confirmar um relato

`POST /relatos/{id}/confirmacoes`, `multipart/form-data` com `foto`.

```json
{
  "relato": { "id": "abc123", "status": "aguardando_confirmacao", "confirmacoes": 2 },
  "pontos": { "total": 3, "meta": 5 }
}
```

Envie sempre `status` e `confirmacoes`. `pontos` é opcional (sem ele o app chama `GET /pontos/me`) e, se vier, é um objeto, não um número.

## Listar resolvidos

`GET /tasks?status=resolvido&lat=-23.60&lng=-46.91` → lista dos problemas já consertados perto do usuário.

```json
[{
  "id": "abc123", "categoria": "buraco", "nivel": "III", "status": "resolvido",
  "endereco": "Rua José Félix, 210", "protocolo": "COTIA-2026-000090",
  "resolvido_em": "2026-11-26", "foto_url": null, "foto_depois_url": null
}]
```

`status` precisa ser `resolvido` (o app descarta o resto). As fotos de antes e depois são opcionais. Não exponha dados de quem relatou.

Ainda falta definir como a prefeitura marca um relato como resolvido (rota e tela próprias, com acesso restrito: o app do cidadão não faz isso).

## Pontos

`GET /pontos/me` → `{ "total": 3, "meta": 5, "cesta_liberada": false }`
