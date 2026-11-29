# Contexto do projeto · AVISA.AÍ

Resumo para retomar o trabalho em outro chat ou computador. Estado em 28/11/2026, noite, tudo na `main`.

## O projeto em uma frase

App do Hackathon FATEC Cotia (*Cotia Inteligente*): o cidadão fotografa um problema urbano, a IA valida as fotos, os vizinhos confirmam o que a IA deixou em dúvida e a prefeitura vê tudo num painel com mapa. Detalhes em [README.md](README.md) e [docs/roadmap.md](docs/roadmap.md).

Categorias: `buraco`, `descarte_irregular`, `esgoto`, `desmatamento` (queimada de vegetação entra aqui; lixo queimado é descarte). Níveis: I (leve), II (médio), III (urgente).

## Quem faz o quê

| Integrante | Frente |
| --- | --- |
| Carlos Eduardo | IA, integração entre as frentes, piloto |
| Maria | IA: fotos de teste, antifraude |
| Felipe Vieira | App do cidadão (`app/avisa-app`) |
| João Marcos | Base simulada e parte preditiva do painel (ainda não feita) |
| Grubisich | Painel da secretaria (`dados/dashboard`) |
| Deyvis | Pitch e financiamento |
| Lucas | Planilha Google, Docker da IA, workflow do Pages |

## Como o piloto roda (decisão: Cloudflare, não GitHub Pages)

Tudo roda no PC do Carlos e sai para a internet por um túnel gratuito do Cloudflare. O pitch é feito assim.

```powershell
node "C:\Users\dudu\Desktop\AVISA AI\AVISA-AI\iniciar-celular.mjs"
```

- Sobe a IA (porta 8000), o app (5173), o painel (5180, servido em `/painel/` no mesmo endereço) e o túnel, e mostra o link `https://...trycloudflare.com/?chave=...`. Abrir esse link **inteiro** no celular (ou QR code).
- O link e a chave mudam a cada execução. Fechar sempre com `Ctrl+C` (fechar no X deixa processos presos nas portas; o script avisa e mostra o comando para liberar).
- `node iniciar-celular.mjs --sem-tunel` roda só no PC.
- Chaves ficam em arquivos fora do Git: `ia/.env` (URL `/exec` da planilha + `CHAVE_GRAVACAO`) e `dados/dashboard/.env` (URL + `CHAVE_LEITURA`). Modelos em `*.env.example`. O `app/avisa-app/.env` usa `VITE_API_MODE=hibrido` (só o relato vai para a IA de verdade; o resto é mock).
- Credencial do Claude: login da CLI `ant` (`ant auth login`) ou `ANTHROPIC_API_KEY`. Modelo do piloto: `claude-sonnet-5-5`.
- No PowerShell deste PC, `npm` dá erro de política de scripts; usar `npm.cmd` ou o Git Bash.

## Como a IA decide (`ia/`)

Antifraude local + Claude com todas as fotos numa chamada. `decisao`:
- `confirmado_ia`: fotos reais, categoria confere, confiança ≥ 80%, sem alertas.
- `precisa_vizinhos`: dúvida ou alerta (ex.: foto sem metadados). Vira task para os vizinhos.
- `rejeitado`: foto falsa, fora do tema, repetida, fotos de lugares diferentes **ou local fora de Cotia** (limite do IBGE em `avisa_ia/cotia_limite.geojson`; recusa sem chamar o Claude; `AVISA_SO_COTIA=0` desliga).

A API grava cada relato na planilha e guarda a foto principal em `ia/dados_locais/fotos/`, servida em `/fotos/{id}.jpg`. Testes: 72 passando (`.venv\Scripts\python -m pytest`).

## App do cidadão (`app/avisa-app`)

- **Entrada:** só CPF; nome só para CPF novo. Sem e-mail, senha nem CEP. gov.br é a próxima fase (preparado, desligado: `VITE_GOVBR_REAL`). Botão Sair no topo.
- **Menu:** Início · Blog · Relatar · Tasks · Pontos · Painel.
- **Início:** cartão da cesta básica ("Faltam N ações") com botão para Relatar.
- **Relatar:** passo 1 categoria + carrossel de avisos (onde você está pelo GPS, o que acontece depois, ponto); passo 2 guia "O que a IA aceita" + 3 a 5 fotos; passo 3 revisão e envio. Local pelo **GPS do celular** na hora (o Android tira o GPS das fotos). Fora de Cotia, o envio é bloqueado. Rascunho no IndexedDB (não perde fotos se a página recarregar).
- **Tasks:** só relatos reais `precisa_vizinhos`, lidos da planilha pelo servidor do app (`vite.planilha.js`, chave de leitura fica no PC). "Ver relato" → descrição da IA, como chegar (Google Maps a pé), progresso de **10 vizinhos**, confirmar com foto.
- **Pontos:** como ganhar, cesta e recompensas de parceiros com nomes **genéricos** (Pizzaria/Atacado/Mercado Parceiro). Não usar marcas reais sem acordo.
- **Blog:** notícias reais da Prefeitura (27/11, com link), fotos de Cotia do Wikimedia Commons com crédito, patrocinados fictícios, relatório de IA com números da base simulada.

## Painel da secretaria (`dados/dashboard`)

- Abas no topo: **Painel** | **Recusados pela IA** (o que a IA recusou e por quê, para o piloto).
- Origem: **Reais | Reais + fictícios | Fictícios**.
- 3 indicadores: recebidos, em aberto, urgentes em aberto. Situação: Em aberto (padrão), Aguardando vizinhos, Resolvidos.
- Mapa abre em **Pontos**. "Ver no mapa" destaca com etiqueta do protocolo; tocar abre a ficha com foto, o que a IA viu e crédito.
- "Últimos relatos recebidos" (reais) em tabela, antes de "Relatos por bairro".
- Base fictícia (`node dados/gerar_base.mjs`): 151 relatos, 40 em aberto, um foco por categoria (buraco Caucaia do Alto, descarte Parque Miguel Mirizola, esgoto Jardim Sandra, desmatamento mata perto da Ressaca), fotos de exemplo em `public/fotos` (créditos em `creditos.json`). Testes: 17 passando (`npm.cmd test`).

## Em aberto

- Confirmações dos vizinhos contam só no aparelho; falta a API e o `Code.gs` gravarem na planilha.
- Parte preditiva do painel (João Marcos): ideias levantadas, nada feito.
- Fotos novas do Commons não entraram em `ia/fotos_teste` (níveis precisam de revisão do grupo).
- Protocolo dos relatos reais é longo e empurra a tabela do painel.
- Workflow do GitHub Pages não foi testado com estas mudanças (o piloto usa o túnel).
- Avaliar o Sonnet com `avaliar.py`; câmera ao vivo sem galeria.

## Links

- Repositório: https://github.com/dudumimimax-code/AVISA-AI
- Roadmap: https://claude.ai/artifact/Vw1mrht9PsUXWwVcp9LkxY
- Design da aba Blog: https://claude.ai/artifact/9ZxSRVRoNhmWDFjpmrqFoV
