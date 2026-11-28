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
| `blog` | `GET /blog/noticias`, `GET /blog/relatorio` | falta |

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

## Aba Blog

`GET /blog/noticias` → lista (ou `{ "items": [...] }`). O app mostra os itens com `destaque: true` no carrossel do topo e os demais em "Mais notícias".

```json
[
  { "id": "b-1", "tipo": "noticia", "destaque": true, "titulo": "Mutirão de manutenção de vias começa na próxima semana", "fonte": "Prefeitura de Cotia", "data": "2026-11-27", "url": "https://..." },
  { "id": "b-2", "tipo": "patrocinador", "destaque": true, "titulo": "Junte 5 pontos e retire sua cesta básica", "fonte": "Mercado Parceiro", "data": "2026-11-26" },
  { "id": "b-3", "tipo": "avisa", "selo": "Resolvido", "destaque": true, "titulo": "Resolvido no Portão: buraco fechado 14 dias depois do relato", "fonte": "AVISA.AÍ", "data": "2025-12-19" }
]
```

- `tipo`: `noticia` (terceiros), `patrocinador` ou `avisa` (destaques do AVISA.AÍ).
- **Patrocinador sempre aparece com o selo "Patrocinado"**: o app força o selo, não depende do que a API mandar.
- **No máximo 1 patrocinador a cada 3 cards do carrossel** (conta também a volta do último para o primeiro). O app aplica a regra (`src/services/blog.js`): o patrocinador que não cabe desce para "Mais notícias". O backend pode mandar a ordem que quiser.
- `url` é opcional e só vale `http`/`https`. Com `url`, o card abre a notícia em outra aba.
- O carrossel troca sozinho a cada 5 s (`CONFIG.BLOG_INTERVALO_MS`) e pausa com mouse, foco do teclado ou toque. Quem usa "reduzir movimento" no aparelho só navega pelas setas.

`GET /blog/relatorio` → resumo e relatório de IA (a tela completa é `src/screens/RelatorioIA.jsx`).

```json
{
  "chamada": "Como está Cotia este mês",
  "titulo": "8 em cada 10 problemas relatados em Cotia já foram resolvidos",
  "resumo": "Buraco segue como o problema mais relatado...",
  "periodo": "dez 2025 a nov 2026",
  "total": 343, "resolvidos": 270, "urgentes": 84, "em_atendimento": 13,
  "percepcoes": [{ "icone": "buraco", "texto": "Buraco é o problema mais relatado: 123 dos 343 relatos (36%)." }],
  "categorias": [{ "rotulo": "Buraco", "total": 123 }],
  "bairros": [{ "nome": "Caucaia do Alto", "total": 61 }],
  "patrocinio": "Relatório apoiado pelo Mercado Parceiro, que doa as cestas básicas"
}
```

`percepcoes[].icone`: `buraco`, `local`, `alerta` ou `info`; `alerta: true` pinta o item em laranja. O percentual de resolvidos o app calcula (`resolvidos / total`). Enquanto o grupo `blog` é mock, os números vêm de `dados/base_simulada.csv` e as notícias são exemplos.

