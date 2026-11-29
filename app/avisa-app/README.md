# AVISA.AÍ · App do cidadão (front-end)

React + Vite, mobile-first. Funciona **sozinho** (modo mock) e se conecta ao backend/IA do grupo
**sem mexer nas telas**.

## Rodar

```bash
npm install
cp .env.example .env
npm run dev        # abra no celular: http://IP-DO-SEU-PC:5173
```

## Aba "Painel" (dashboard de dados)

A aba mostra o app de `dados/dashboard`, com **dados fictícios**, dentro de um quadro. O `npm run dev` do app já sobe o painel na porta 5180 e o entrega em `/painel/`, no mesmo endereço do app (por isso funciona também por um túnel do Cloudflare). Só na primeira vez, instale as dependências dele:

```bash
npm install --prefix ../../dados/dashboard
```

Isso vale para o `npm run dev`; no `npm run preview` o painel precisa ser iniciado à parte. Para usar um painel em outro endereço, defina `VITE_DASHBOARD_URL` no `.env` (aí o app não sobe o local).

## Como o app se adapta às ferramentas dos outros

| Se o grupo decidir... | Você muda só... |
|---|---|
| Backend em Python, Node, etc. | `VITE_API_MODE=http` no `.env` |
| Só parte do backend pronta | `VITE_API_MODE=hibrido` e `VITE_API_REAL` (veja `docs/CONTRATO_API.md`) |
| Rotas com outros nomes | `ENDPOINTS` em `src/config.js` |
| JSON com outros nomes de campo (`gravidade`, `protocol`...) | `src/services/mappers.js` |
| Categorias com outros ids (`descarte_irregular`) | `API_CATEGORIA_IDS` em `src/config.js` |
| Quantas confirmações validam | `VITE_CONFIRMACOES` |
| GPS em vez de CEP | `VITE_LOCATION_MODE=gps` |
| Internet caiu na demo | automático: `VITE_API_FALLBACK_MOCK=true` volta para o mock (desligue fora da demo) |
| Login com Google real | `VITE_GOOGLE_CLIENT_ID` no `.env` (sem ele, botão de demonstração) |

## Estrutura

```
src/
  config.js            decisões do grupo (único lugar)
  services/
    contract.js        formatos que as telas esperam (leia primeiro)
    api.js             fachada: telas só conhecem isto
    adapters/mock.js   backend falso (demo offline)
    adapters/http.js   backend real
    mappers.js         resposta do backend -> contrato do front
    location.js        CEP / GPS isolado
  state/AppContext     usuário e pontos
  screens/             Cadastro, Relato, Resultado, Tasks, Pontos
  components/          PhotoCapture, CategoryPicker, StampCard, LevelBadge...
```

## Acesso e identidade

- **Criar conta:** nome, e-mail, CPF e senha (todos obrigatórios), com validação na tela.
- **Entrar:** e-mail e senha.
- **Google:** disponível nas duas opções. Conta Google nova passa pela tela `CompletarCadastro` para informar o CPF, então toda conta tem CPF.
- **Localização:** CEP ou GPS, pedido uma vez (o app lembra nas próximas entradas).

Senha e CPF só existem no estado da tela enquanto a pessoa digita e vão ao backend por HTTPS. Nunca são salvos no aparelho.
Tudo o que o backend precisa implementar está em **`docs/CONTRATO_AUTH.md`**. Mande esse arquivo para o Carlos e a Maria.

## Contrato dos demais endpoints

Detalhes e exemplos de JSON em **`docs/CONTRATO_API.md`**.

| Endpoint | Entrada | Saída mínima |
|---|---|---|
| `POST /relatos` (multipart) | `fotos` (o app envia de 3 a 5), `categoria, lat, lng, cep` | `{id, categoria, nivel, veracidade, status, protocolo}` |
| `GET /tasks?lat=&lng=` | | lista de relatos com `confirmacoes`, `distancia_m`, `endereco` |
| `POST /relatos/{id}/confirmacoes` (multipart) | `foto` | relato atualizado (+ `pontos`, opcional) |
| `GET /tasks?status=resolvido` | | relatos consertados, com `resolvido_em` |
| `GET /pontos/me` | | `{total, meta}` |

Todas as chamadas levam `Authorization: Bearer <token>`. O usuário é identificado pelo token.
`nivel` pode vir como `1/2/3` ou `"I"/"II"/"III"`; `veracidade` como 0–1 ou 0–100.
`status`: `aguardando_confirmacao`, `confirmado`, `rejeitado`.

## Decisões assumidas (altere em `config.js`)

- 3 confirmações validam um relato (pergunta em aberto no grafo).
- 1 ponto por relato **e** 1 por confirmação; 5 pontos = cesta básica.
- Localização por CEP (fluxo aprovado); GPS fica como estratégia alternativa.
- Cadastro com e-mail, CPF e senha; Google como alternativa. gov.br fica como evolução.
