# Backend · AVISA.AÍ (esboço)

API em Python (FastAPI) com SQLite, organizada em MVC com DAO. Atende o [app](../app/avisa-app) e o [dashboard](../dados) e repassa as fotos para a [IA](../ia/README.md).

## Camadas

```
requisição → controllers → services → dao → SQLite
                  ↓            ↓
                views        models
```

| Pasta em `avisa_backend/` | Papel | Pode conter |
| --- | --- | --- |
| `models/` | Model: entidades (`Usuario`, `Relato`, `Bairro`, `ChuvaMensal`) | só dados e regras da própria entidade |
| `views/` | View: o JSON de cada cliente (`app_view`, `painel_view`) | só conversão |
| `controllers/` | Controller: rotas HTTP | ler a entrada, chamar o service, devolver a view |
| `services/` | Regras de negócio, segurança e cliente da IA | sem HTTP e sem SQL |
| `dao/` | Acesso a dados: interfaces em `base.py` + versão SQLite | o único lugar com SQL de consulta |
| `database/` | Conexão e `schema.sql` | |

Para trocar de banco, escreva novas classes para as interfaces de `dao/base.py` e ajuste `database/`, `controllers/dependencias.py` e a transação (`with self.db:`) dos services.

## Rotas

| Rota | Quem usa | Estado |
| --- | --- | --- |
| `POST /auth/registro`, `/auth/login` | app | feito |
| `POST /auth/google` | app | **falta** (responde 501) |
| `POST /usuarios/me/cpf` | app | feito |
| `POST /relatos` | app | feito (chama a IA) |
| `GET /tasks`, `GET /tasks?status=resolvido` | app | feito |
| `POST /relatos/{id}/confirmacoes` | app | feito |
| `GET /pontos/me` | app | feito |
| `GET /painel/base` | dashboard (secretaria) | feito; o dashboard ainda lê o arquivo |
| `PATCH /painel/relatos/{id}/status` | dashboard (secretaria) | feito; falta a tela |

## Rodar

Dentro de `backend\`:

```powershell
python -m venv .venv
```

```powershell
.venv\Scripts\python -m pip install -r requirements.txt
```

```powershell
$env:AVISA_SEGREDO = "troque-por-um-texto-longo-e-aleatorio"
```

```powershell
.venv\Scripts\python seed.py
```

```powershell
.venv\Scripts\python -m uvicorn avisa_backend.main:app --reload --port 8001
```

Documentação interativa: <http://localhost:8001/docs>. A IA continua na porta 8000; sem ela, os relatos vão para os vizinhos.

Guarde o `AVISA_SEGREDO`: se ele mudar, o backend deixa de reconhecer CPFs já cadastrados.

Testes (DAOs, services, views e rotas HTTP, sem chamar a IA de verdade):

```powershell
.venv\Scripts\python -m unittest discover -s tests -t .
```

## Ligar o app e o dashboard

**App:** em `src/config.js`, troque o caminho de `criarRelato` para `/relatos`. No `.env`:

```
VITE_API_MODE=http
VITE_API_URL=http://localhost:8001
```

`/auth/google` ainda não existe, então use cadastro por e-mail.

**Dashboard:** trocar o `import base from '../../base_simulada.json'` por um `fetch` em `/painel/base`, o que exige uma tela de login da secretaria. O formato é o mesmo do arquivo.

## O que falta

- Login com Google.
- A foto do vizinho só é recusada quando a IA rejeita; categoria diferente ainda conta como confirmação.
- Limite de tentativas no login e no cadastro; confirmação de e-mail.
- Servir as fotos com controle de acesso (`foto_url` vem `null`) e foto do "depois".
- Chuva dos relatos novos (`chuva_mm_7d`) e atualização da tabela de chuva: sem isso a previsão do painel não aprende com dados novos.
- Se a IA registrar a foto e o backend falhar ao salvar, o reenvio cai como foto repetida.
- Migrações de banco (hoje o `schema.sql` só cria o que não existe).

## Decisões para o grupo confirmar

- **Pontos:** 1 por relato não rejeitado e 1 por confirmação, como no mock do app. O roadmap sugere dar ponto só depois da confirmação.
- **Confirmações:** 3 para validar (pergunta em aberto no roadmap).
- **Protocolo:** o backend usa `COTIA-AAAA-NNNNNN` (contrato do app); a base simulada usa `AVS-AAAA-NNNNN`.
- **Sem nível:** se a IA estiver fora do ar, o painel mostra o relato como nível I.
