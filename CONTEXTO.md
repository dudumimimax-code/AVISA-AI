# Contexto do projeto · AVISA.AÍ

Resumo para retomar o trabalho em outro computador (por exemplo, na FATEC), por uma pessoa ou por um assistente de IA. Estado em 28/11/2026.

## O projeto em uma frase

App do Hackathon FATEC Cotia (*Cotia Inteligente*): o cidadão fotografa um problema urbano, a IA valida a foto, os vizinhos confirmam e a prefeitura recebe tudo organizado. Detalhes em [README.md](README.md) e [docs/roadmap.md](docs/roadmap.md).

Categorias: `buraco`, `descarte_irregular`, `esgoto`, `desmatamento` (queimadas entram aqui). Níveis de gravidade: I (leve), II (médio), III (urgente).

## Quem faz o quê

| Integrante | Frente |
| --- | --- |
| Carlos Eduardo | IA: prompt, avaliação, API e ligação entre as frentes |
| Maria | IA: fotos de teste, antifraude, integração |
| Felipe Vieira | App do cidadão (`app/avisa-app`) |
| João Marcos | Base simulada, mapa de calor, modelo preditivo |
| Grubisich | Portal de notícias (fase 2) |
| Deyvis | Pitch e financiamento |

## Onde está cada coisa

| Pasta | O que tem | Estado |
| --- | --- | --- |
| `ia/` | Módulo de IA em Python: API `/analisar`, classificador com Claude, antifraude, testes | Funcionando com o Claude de verdade |
| `ia/fotos_teste/` | 52 fotos de teste: 4 categorias × 3 níveis, `outro`, `falsa`, `morador_errou` | No repositório |
| `ia/avaliar.py` | Mede o acerto da IA: categoria, nível e se percebe quando o morador errou a categoria | Pronto, ainda não rodou com a base completa |
| `app/avisa-app/` | App React + Vite do Felipe, já chama `/analisar` no modo `http` | Esqueleto pronto |
| `docs/` | Roadmap, grafo da equipe, próximos passos e tutorial das fotos | |
| `dados/`, `portal/`, `pitch/` | Vazias | |

Documentos que valem ler: [ia/README.md](ia/README.md) (contrato da API), [docs/proximos-passos.md](docs/proximos-passos.md) e [docs/tutorial-fotos-teste.md](docs/tutorial-fotos-teste.md).

## Como a IA decide

Antifraude local (foto repetida, GPS longe, foto velha, sem metadados) mais o Claude (`claude-opus-5-5`, esforço baixo, saída em JSON). A resposta traz `decisao`:

- `confirmado_ia`: foto real, categoria confere, confiança de 80% ou mais. Vira protocolo e ponto no mapa.
- `precisa_vizinhos`: dúvida, alerta de antifraude ou IA fora do ar. Vira task para os vizinhos.
- `rejeitado`: foto repetida, falsa ou fora do tema.

O modelo muda pela variável `AVISA_IA_MODELO` (ex.: `claude-sonnet-5-5`), sem mexer no código.

## Rodar na FATEC

### 1. Programas

Git, Python 3.12 ou mais novo (marcar "Add python.exe to PATH") e, só para o app, Node.js 18 ou mais novo.

### 2. Baixar e preparar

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

Conferir (não gasta créditos; deve dar 42 testes passando):

```powershell
.venv\Scripts\python -m pytest
```

### 3. Credencial do Claude (PC compartilhado: não deixar salva)

Escolha uma opção:

- **Login da CLI `ant`:** baixe `ant_<versão>_windows_amd64.zip` em github.com/anthropics/anthropic-cli/releases, extraia o `ant.exe` e rode `ant auth login`. No prompt `Code:`, cole o código que aparece no navegador. **No fim do dia: `ant auth logout`.**
- **Chave de API só nesta janela:** `$env:ANTHROPIC_API_KEY = "sua-chave"`. Nunca use `setx` num PC compartilhado e nunca coloque a chave em arquivo do projeto.

A conta precisa ter créditos no console (platform.claude.com).

### 4. Avaliar a IA com as fotos

```powershell
.venv\Scripts\python avaliar.py fotos_teste
```

São 52 chamadas pagas, cerca de US$ 0,50 a 1,00 no Opus 5.5. Para comparar com o Sonnet 5.5:

```powershell
$env:AVISA_IA_MODELO = "claude-sonnet-5-5"; .venv\Scripts\python avaliar.py fotos_teste
```

### 5. Subir a API

```powershell
.venv\Scripts\python -m uvicorn avisa_ia.api:app --port 8000
```

Testar mandando uma foto em <http://localhost:8000/docs>.

### 6. App do Felipe ligado na API (opcional)

Em outro PowerShell, dentro de `AVISA-AI\app\avisa-app`, crie um arquivo `.env` com:

```
VITE_API_MODE=http
VITE_API_URL=http://localhost:8000
```

Depois:

```powershell
npm install
```

```powershell
npm run dev
```

### 7. Antes de ir embora

`ant auth logout` (se usou o login) e apague a pasta `AVISA-AI` do PC.

## Decisões já tomadas

- Fotos de teste ficam no repositório público para rodar em qualquer PC. Não subir foto com rosto, placa ou endereço sem autorização.
- Fotos tiradas da internet podem sair como `falsa` mesmo na categoria certa: é efeito da fonte, não erro da IA.
- Queimada fica dentro de `desmatamento` por enquanto.
- `outro` = foto real sem problema (gato, carro). `falsa` = imagem de problema que não foi tirada no local (gerada por IA, print, foto de tela, pintura).

## Em aberto

- Rodar `avaliar.py` com a base completa, comparar Opus e Sonnet e ajustar o prompt pelos erros.
- Câmera ao vivo no app, sem galeria, para impedir upload de foto pronta (mudar `PhotoCapture.jsx`, combinar com o Felipe).
- Queimada ativa: o app deveria mostrar "Ligue 193" na hora.
- Acrescentar "imagem gerada por IA" ao prompt se a avaliação mostrar que a IA deixa passar.
- Backend de login, tasks e pontos ainda não existe. O que ele precisa entregar está em `app/avisa-app/docs/` (`CONTRATO_AUTH.md` e `CONTRATO_API.md`); até lá o app roda com `VITE_API_MODE=hibrido`.
- Perguntas do roadmap: quem paga a cesta básica, quantas confirmações validam um relato, quem faz a base simulada.

## Links

- Repositório: https://github.com/dudumimimax-code/AVISA-AI
- Roadmap vivo da equipe: https://claude.ai/artifact/Vw1mrht9PsUXWwVcp9LkxY
- Quadro da equipe (grafo): https://claude.ai/artifact/QJupZnkkDwhPQtr1F8xtrg
