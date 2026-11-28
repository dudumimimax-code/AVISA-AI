# Contexto do projeto · AVISA.AÍ

Resumo para retomar o trabalho em outro computador (em casa ou na FATEC), por uma pessoa ou por um assistente de IA. Estado em 28/11/2026, fim do dia, `main` no commit `be79c35`.

## O projeto em uma frase

App do Hackathon FATEC Cotia (*Cotia Inteligente*): o cidadão fotografa um problema urbano, a IA valida as fotos, os vizinhos confirmam e a prefeitura vê tudo num painel com mapa de calor. Detalhes em [README.md](README.md) e [docs/roadmap.md](docs/roadmap.md).

Categorias: `buraco`, `descarte_irregular`, `esgoto`, `desmatamento` (queimadas entram aqui). Níveis de gravidade: I (leve), II (médio), III (urgente).

## Quem faz o quê

| Integrante | Frente |
| --- | --- |
| Carlos Eduardo | IA: prompt, avaliação, API e ligação entre as frentes; agora, publicar o piloto |
| Maria | IA: fotos de teste, antifraude, integração |
| Felipe Vieira | App do cidadão (`app/avisa-app`) |
| João Marcos | Base simulada, mapa de calor, modelo preditivo |
| Grubisich | Painel da secretaria (`dados/dashboard`) e portal de notícias (fase 2) |
| Deyvis | Pitch e financiamento |
| Lucas | Deploy do piloto: planilha Google, Docker da IA e workflow do GitHub Pages (PR #8) |

## Onde está cada coisa

| Pasta | O que tem | Estado |
| --- | --- | --- |
| `ia/` | API da IA em Python (FastAPI): `/analisar` com 1 a 5 fotos, Claude, antifraude, gravação na planilha, `Dockerfile` | Pronta; 60+ testes passando |
| `ia/fotos_teste/` | Fotos de teste por categoria e nível, `outro`, `falsa`, `morador_errou` | No repositório |
| `ia/avaliar.py` | Mede o acerto da IA (uma foto por vez) | Rodado com o Opus; ver "Avaliação" |
| `app/avisa-app/` | App React + Vite do Felipe: categoria primeiro, de 3 a 5 fotos, modo `hibrido` (só o relato vai para a IA de verdade) | Pronto para o piloto |
| `dados/dashboard/` | Painel da secretaria: indicadores, mapa de calor, gráficos, previsão; junta a base fictícia com os relatos reais da planilha | Pronto |
| `planilha/` | `Code.gs` (Apps Script) e o passo a passo da planilha Google que serve de banco do piloto | Pronto |
| `.github/workflows/pages.yml` | Publica o app na raiz do GitHub Pages e o painel em `/painel/` | Pronto, falta ativar |
| `backend/` (PR #7, aberto) | Esboço de backend MVC para login, tasks e pontos | Em revisão |
| `docs/` | Roadmap, grafo da equipe, próximos passos, tutorial das fotos, resultados das avaliações | |

## Como o piloto funciona

```
Celular ─► App (GitHub Pages) ─► API da IA (Docker no Render) ─► Apps Script ─► Google Sheets
                                                                                    │
                          Painel da secretaria (GitHub Pages /painel/) ◄── lê ──────┘
```

- A chave do Claude fica só no Render. Nada de segredo vai para o GitHub Pages, que é público.
- Quem grava na planilha é a API (`CHAVE_GRAVACAO`, só no Render). O painel lê com a `CHAVE_LEITURA`, que fica visível no site; por isso a planilha não guarda nome nem CPF.
- A foto principal de cada relato vai para uma pasta **privada** do Drive da conta dona da planilha.
- Detalhes e colunas: [planilha/README.md](planilha/README.md).

## Como a IA decide

Antifraude local (foto repetida, GPS longe, foto velha, sem metadados e, com várias fotos, horário e GPS entre elas) mais o Claude, com todas as fotos numa chamada só. A resposta traz `decisao`:

- `confirmado_ia`: fotos reais, categoria confere, confiança de 80% ou mais, sem alertas. Vira protocolo e ponto no mapa.
- `precisa_vizinhos`: dúvida, alerta de antifraude, uma foto suspeita ou IA fora do ar. Vira task para os vizinhos.
- `rejeitado`: foto repetida, falsa, fora do tema ou fotos de lugares diferentes.

**Modelo:** o código usa `claude-opus-5-5` por padrão, mas a decisão é usar o **Sonnet 5.5** (o Opus ficou caro). No Render, defina `AVISA_IA_MODELO=claude-sonnet-5-5`; no PC, `$env:AVISA_IA_MODELO = "claude-sonnet-5-5"`.

## Avaliação da IA (Opus 5.5, uma foto por relato)

| | Prompt antigo | Prompt revisado |
| --- | --- | --- |
| Categorias | 38/44 | 41/44 |
| Nível exato | 12/28 | 14/28 |
| Morador errou a categoria | 8/8 percebeu | 8/8 percebeu |

Os 3 erros restantes eram gabarito ambíguo e já foram corrigidos (fotos movidas, regra de desenho e print no prompt). O nível continua puxando para o II: a expectativa é melhorar com as 3 a 5 fotos com referência de tamanho, o que só dá para medir com relatos reais. Saída completa em [docs/avaliacoes/](docs/avaliacoes/). O Sonnet ainda não foi avaliado.

## Próximo passo: publicar o piloto no GitHub Pages

O código está pronto; falta configurar as contas. Faça nesta ordem.

### 1. Planilha Google

Já existe uma planilha publicada (o `.env` do PC da FATEC apontava para ela). Pergunte ao Lucas a URL `/exec` e as duas chaves, ou rode `mostrarChaves` no Apps Script. Se for criar outra, siga [planilha/README.md](planilha/README.md), passos 1 e 2.

### 2. API da IA no Render

1. Em <https://render.com>, crie um **Web Service** ligado ao repositório, com **Root Directory** `ia` e ambiente **Docker** (usa o `ia/Dockerfile`).
2. Variáveis de ambiente:

| Variável | Valor |
| --- | --- |
| `ANTHROPIC_API_KEY` | sua chave da API (segredo) |
| `AVISA_IA_MODELO` | `claude-sonnet-5-5` |
| `AVISA_ORIGENS` | `https://dudumimimax-code.github.io` |
| `AVISA_PLANILHA_URL` | URL `/exec` da planilha |
| `AVISA_PLANILHA_CHAVE` | `CHAVE_GRAVACAO` |
| `AVISA_CHAVE_LANCAMENTO` | uma senha inventada por você (segredo). Com ela, a API só aceita quem abriu o app pelo link `...github.io/AVISA-AI/?chave=SUA-CHAVE` (o do QR code), para ninguém gastar seus créditos só por achar a URL |

3. Teste: `https://<seu-servico>.onrender.com/saude` deve responder `{"ok": true}`. No plano grátis, a primeira chamada depois de um tempo parado demora uns 30 a 60 s.

### 3. GitHub

1. **Settings > Secrets and variables > Actions > Variables**:
   - `AVISA_API_URL` = URL do Render (sem barra no fim)
   - `AVISA_PLANILHA_URL` = URL `/exec`
   - `AVISA_PLANILHA_LEITURA` = `CHAVE_LEITURA`
2. **Settings > Pages > Source: GitHub Actions.**
3. **Actions > App no GitHub Pages > Run workflow.**
4. App: `https://dudumimimax-code.github.io/AVISA-AI/`. Painel: `https://dudumimimax-code.github.io/AVISA-AI/painel/`.

### 4. Ensaio

No celular, abra o app pelo link com `?chave=` (gere um QR code com ele), escolha a categoria, tire de 3 a 5 fotos de um problema real e envie. Confira a resposta da IA, a linha nova na planilha e o ponto no painel (filtro **Origem dos dados**; atualiza a cada minuto).

## Rodar no PC de casa

Programas: Git, Python 3.12+ (marcar "Add python.exe to PATH") e Node.js 18+.

```powershell
git clone https://github.com/dudumimimax-code/AVISA-AI.git
```

```powershell
cd AVISA-AI\ia
```

```powershell
python -m venv .venv
```

```powershell
.venv\Scripts\python -m pip install -r requirements.txt
```

```powershell
.venv\Scripts\python -m pytest
```

Credencial do Claude: no PC de casa pode usar `setx ANTHROPIC_API_KEY "sua-chave"` (abra outro PowerShell depois) ou o login da CLI `ant` (github.com/anthropics/anthropic-cli/releases, `ant auth login`). Nunca coloque a chave em arquivo do projeto.

Subir a API local (com Sonnet):

```powershell
$env:AVISA_IA_MODELO = "claude-sonnet-5-5"; .venv\Scripts\python -m uvicorn avisa_ia.api:app --port 8000
```

App e painel juntos (o `npm run dev` do app já sobe o painel), em outro PowerShell dentro de `AVISA-AI\app\avisa-app`, com um `.env` copiado de `.env.example`:

```powershell
npm install
```

```powershell
npm run dev
```

Avaliar a IA (cada foto é uma chamada paga; o `-u` mostra o progresso):

```powershell
$env:AVISA_IA_MODELO = "claude-sonnet-5-5"; .venv\Scripts\python -u avaliar.py fotos_teste | Tee-Object -FilePath resultado_sonnet.txt
```

## Decisões já tomadas

- Banco do piloto: planilha Google via Apps Script, não um banco próprio.
- Modelo: Sonnet 5.5 no piloto, por custo.
- Relato com 3 a 5 fotos, na ordem: de longe, de perto, com referência de tamanho.
- Fotos de teste ficam no repositório público. As selfies em `ia/fotos_teste/outro/` são da internet e ficam.
- Lixo queimado é `descarte_irregular`; queimada de vegetação fica em `desmatamento`.
- `outro` = foto sem problema. `falsa` = imagem de problema que não foi tirada no local; desenho, print e carimbo de outra cidade são sempre `falsa`.

## Em aberto

- Publicar o piloto (seção acima) e fazer o ensaio com o celular.
- Avaliar o Sonnet com `avaliar.py` e comparar com o Opus.
- `avaliar.py` mede uma foto por vez: montar uma base de relatos reais com 3 a 5 fotos para medir o ganho de verdade.
- Câmera ao vivo no app, sem galeria, para impedir foto pronta.
- Queimada ativa: o app deveria mostrar "Ligue 193" na hora.
- Revisar o PR #7 (backend de login, tasks e pontos).
- Perguntas do roadmap: quem paga a cesta básica, quantas confirmações validam um relato.

## Links

- Repositório: https://github.com/dudumimimax-code/AVISA-AI
- Roadmap vivo da equipe: https://claude.ai/artifact/Vw1mrht9PsUXWwVcp9LkxY
- Quadro da equipe (grafo): https://claude.ai/artifact/QJupZnkkDwhPQtr1F8xtrg
