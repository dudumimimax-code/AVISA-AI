# Contexto do projeto · AVISA.AÍ

Resumo para retomar o trabalho em outro chat ou computador. Estado em 29/11/2026, tudo na `main`.

## O projeto em uma frase

App do Hackathon FATEC Cotia (*Cotia Inteligente*): o cidadão fotografa um problema urbano, a IA valida as fotos, os vizinhos confirmam o que a IA deixou em dúvida e a prefeitura vê tudo num painel com mapa. Detalhes em [README.md](README.md) e [docs/roadmap.md](docs/roadmap.md).

Categorias: `buraco`, `descarte_irregular`, `esgoto`, `desmatamento` (queimada de vegetação entra aqui; lixo queimado é descarte). Níveis: I (leve), II (médio), III (urgente).

## Foco agora: o pitch

O produto está bom para apresentar: **prioridade total no pitch** (7 minutos), sem funcionalidade nova que não ajude a apresentação.

- **Roteiro (doc de 7 min):** https://claude.ai/artifact/9SJzXUXdCuKTzV2VrQyypE
- **Quadro do grupo:** https://claude.ai/artifact/QJupZnkkDwhPQtr1F8xtrg (verde = feito, azul = em andamento, branco = a fazer, contorno terracota = prioridade)
- Pitch e financiamento: Deyvis.

### Números com fonte (usar só estes; fontes no doc)

- Guarda Ambiental de Cotia: **3 agentes e 1 viatura** (Prefeitura, nov/2025).
- Cotia: cerca de **300 mil habitantes**, 325 km².
- Sabesp: **64% de coleta e 39% de tratamento** de esgoto (out/2026).
- Inspetor Fiscal Ambiental: R$ 5.501,63 (edital 04/2024, 1 vaga).
- "Precisa de 10 fiscais" **não tem fonte**: não usar.
- Vender o app como **multiplicador dos fiscais**, não substituto.
- Custo da IA (medido em 28/11, 1 foto por chamada): cerca de **US$ 0,60 por 1.000 relatos** no Haiku (US$ 10 no Sonnet). Com 3 a 5 fotos, sobe.

### O que dizer com honestidade (a banca pode perguntar)

- A base do painel é **simulada**; só os relatos do piloto são reais.
- A chuva da previsão é **fictícia** e o modelo de agravamento (Cox) foi treinado em **histórico simulado**.
- A previsão por bairro no app é texto fixo; as recompensas e os parceiros são exemplos genéricos.
- gov.br é próxima fase; confirmações dos vizinhos ainda contam só no aparelho.

### Vídeo do app (`pitch/video/`)

- Vídeo de cerca de 1 minuto feito em Remotion: roteiro e narração em [pitch/video/narracao.md](pitch/video/narracao.md).
- Arquivos prontos em `pitch/video/out/` (`avisa-ai.mp4` e `avisa-ai-60s.mp4`). A pasta `out/` **não vai para o Git**: levar os MP4 em pendrive ou Drive.
- Renderizar de novo: `npm.cmd install` e `npm.cmd run render` dentro de `pitch/video`.

### Checklist antes de apresentar (FATEC)

1. Rodar o piloto e conferir `Modelo: claude-haiku-5-5` e `Planilha: ligada`.
2. Abrir o link completo no celular e fazer **um relato real** (3 fotos) até aparecer no painel.
3. Ainda não testados no celular: o Haiku com várias fotos e o pop-up "você não está no local".
4. Confirmar relato exige estar a menos de 150 m (`VITE_RAIO_CONFIRMACAO` no `app/avisa-app/.env` aumenta o raio para demonstrar).
5. Relato fora de Cotia é recusado: conferir se a FATEC e o GPS caem dentro do município.
6. **Plano B:** se a rede bloquear o túnel, usar o 4G do celular como internet do PC; se falhar, mostrar o vídeo.

### Levar o piloto para outro computador

Se for o mesmo notebook, basta rodar o comando da próxima seção. Em outro PC:

1. Instalar Git, Node, Python e o `cloudflared` (`winget install --id Cloudflare.cloudflared`).
2. `git clone https://github.com/dudumimimax-code/AVISA-AI`
3. Em `ia/`: `python -m venv .venv` e `.venv\Scripts\python -m pip install -r requirements.txt`.
4. `npm.cmd install --prefix app/avisa-app` e `npm.cmd install --prefix dados/dashboard`.
5. Copiar do PC do Carlos, por meio privado, o que **não está no Git**: `ia/.env`, `app/avisa-app/.env`, `dados/dashboard/.env` e, para as fotos dos relatos já feitos, a pasta `ia/dados_locais/`.
6. Credencial do Claude: `ant auth login` ou `ANTHROPIC_API_KEY`. Nunca colar chave no chat nem no Git.

## Regras do grupo para a IA que ajuda no projeto

- **Testes do modelo sem custo:** não rodar `ia/avaliar.py` nem fazer request pago na API sem o Carlos pedir. Usar `pytest` (offline). Medir o acerto real do prompt exige a API: explicar isso e deixar o Carlos decidir.
- Não usar marcas reais de parceiros sem acordo.

## Quem faz o quê

| Integrante | Frente |
| --- | --- |
| Carlos Eduardo | IA, integração entre as frentes, piloto |
| Maria | IA: fotos de teste, antifraude |
| Felipe Vieira | App do cidadão (`app/avisa-app`) |
| João Marcos | Painel da secretaria (`dados/dashboard`): base simulada, indicadores, mapa, insights e previsões (Cox + explicação por IA), como no grafo e no roadmap |
| Grubisich | Portal de notícias (Fase 2); colaborou no painel |
| Deyvis | Pitch e financiamento |
| Lucas | Planilha Google, Docker da IA, workflow do Pages |

## Versão publicada para a Secretaria do Meio Ambiente (30/11)

O secretário pediu um protótipo funcional. Decisão: **app e painel no GitHub Pages, IA no Render grátis com o Haiku**, planilha Google como banco. Link fixo, PC desligado. Passo a passo e limitações em [docs/publicar.md](docs/publicar.md).

- Confirmações dos vizinhos agora gravam na planilha (API `POST /relatos/{id}/confirmacoes` → `Code.gs` `acao: 'confirmar'`); com 10, `status = confirmado`, `validado_por = vizinhos`.
- Tasks publicadas vêm da API (`GET /tasks/aguardando`); fotos vêm do Drive via `doGet?foto=ID` quando o disco do Render apagou.
- Painel publicado lê a planilha a cada 20 s e não chama o LLM (`VITE_LLM_DESLIGADO`).
- O piloto pelo túnel (abaixo) continua funcionando igual.

## Como o piloto roda (Cloudflare)

Tudo roda no PC do Carlos e sai para a internet por um túnel gratuito do Cloudflare. O pitch é feito assim.

```powershell
node "C:\Users\dudu\Desktop\AVISA AI\AVISA-AI\iniciar-celular.mjs"
```

- Sobe a IA (porta 8000), o app (5173), o painel (5180, servido em `/painel/` no mesmo endereço) e o túnel, e mostra o link `https://...trycloudflare.com/?chave=...`. Abrir esse link **inteiro** no celular (ou QR code).
- O link e a chave mudam a cada execução. Fechar sempre com `Ctrl+C` (fechar no X deixa processos presos nas portas; o script avisa e mostra o comando para liberar).
- `node iniciar-celular.mjs --sem-tunel` roda só no PC.
- A IA não recarrega sozinha: mudou o código ou o prompt em `ia/`, reiniciar.
- Chaves ficam em arquivos fora do Git: `ia/.env` (URL `/exec` da planilha + `CHAVE_GRAVACAO`) e `dados/dashboard/.env` (URL + `CHAVE_LEITURA`). Modelos em `*.env.example`. O `app/avisa-app/.env` usa `VITE_API_MODE=hibrido` (só o relato vai para a IA de verdade; o resto é mock).
- Credencial do Claude: login da CLI `ant` (`ant auth login`) ou `ANTHROPIC_API_KEY`. Modelo do piloto: `claude-haiku-5-5` (trocado do Sonnet em 28/11, ver comparação abaixo).
- No PowerShell deste PC, `npm` dá erro de política de scripts; usar `npm.cmd` ou o Git Bash.

### Por que não o GitHub Pages (avaliado em 28/11, revisto em 30/11: ver acima)

- Só as telas com dados de exemplo: fácil (o workflow `.github/workflows/pages.yml` já existe, não testado). Serviria de vitrine com link fixo.
- Com IA, Tasks e fotos reais: trabalho considerável. O Pages não roda a IA (precisaria hospedar, com chave de API paga), as Tasks dependem de `vite.planilha.js` (servidor local), as fotos ficam no disco do PC, e o painel publicado levaria a chave de leitura da planilha, que ficaria pública.
- Link fixo com tudo real: túnel nomeado do Cloudflare com domínio próprio (pago), com o PC ligado.

## Como a IA decide (`ia/`)

Antifraude local + Claude com todas as fotos numa chamada. `decisao`:
- `confirmado_ia`: fotos reais, categoria confere, confiança ≥ 80%, sem alertas.
- `precisa_vizinhos`: dúvida ou alerta (ex.: foto sem metadados). Vira task para os vizinhos.
- `rejeitado`: foto falsa, fora do tema, repetida, fotos de lugares diferentes **ou local fora de Cotia** (limite do IBGE em `avisa_ia/cotia_limite.geojson`; recusa sem chamar o Claude; `AVISA_SO_COTIA=0` desliga).

Critérios contra relato falso (prompt em `avisa_ia/classificador.py`, espelhados no guia do app em `config.js`):
- **Buraco:** falha com profundidade **e** no caminho de carros ou pessoas. Não valem rachadura, remendo, tampa de bueiro, quintal, gramado ou obra sinalizada.
- **Esgoto:** precisa de sinal de esgoto (água escura, espuma, dejetos) em vala, córrego, cano ou bueiro. Não valem chuva, água limpa (inclusive vazamento), córrego limpo ou cano seco.
- Se a foto não deixa decidir, vai para os vizinhos.

A API grava cada relato na planilha e guarda a foto principal em `ia/dados_locais/fotos/`, servida em `/fotos/{id}.jpg`. Testes: 72 passando (`.venv\Scripts\python -m pytest`).

### Sonnet 5.5 x Haiku 5.5 (`fotos_teste`, 28/11, prompt atual, 1 foto por chamada, 1 rodada)

| Medida | Sonnet | Haiku |
| --- | --- | --- |
| Categoria | 39/44 | 39/44 |
| Morador errou (percebeu / acertou, de 8) | 7 / 5 | 8 / 6 |
| Nível exato / erro até 1 (de 27) | 15 / 23 | 14 / 24 |
| Falsas e fora do tema recusadas | 17/17 | 17/17 |
| Problemas (35): confirmados / vizinhos / recusados | 17 / 15 / 3 | 15 / 17 / 3 |
| Tempo mediano (máximo) | 2,4 s (3,3) | 1,9 s (5,9) |
| Custo das 52 fotos | US$ 0,54 | US$ 0,03 |

- Os dois recusaram os mesmos 3 problemas: a foto de agência (repetida em 2 pastas, recusa correta) e `buraco_08` (asfalto remendado e raso; revisar o gabarito).
- Decisão calculada sem o antifraude local (EXIF, local, repetidas). Não testado com várias fotos por relato.
- O Haiku não tem modelo reserva no servidor se recusar uma foto (o relato vai para os vizinhos).
- **O piloto passou para o Haiku.** Para voltar: `AVISA_IA_MODELO=claude-sonnet-5-5` em `ia/.env` e reiniciar.
- Antes dos critérios novos, o Sonnet marcava 42/44 na categoria; a queda vem de casos de buraco e esgoto duvidosos que agora vão para os vizinhos ou são recusados.
- "Treinar" aqui é avaliar e ajustar o prompt; não há treinamento de modelo.

## App do cidadão (`app/avisa-app`)

- **Entrada:** sem login (30/11: a tela de CPF atrapalhou o pitch). O app abre direto no Início; cada aparelho ganha um usuário anônimo (`state/AppContext.jsx`) que guarda pontos, protocolos e tasks confirmadas. Sem botão Sair. gov.br é a próxima fase.
- **Abertura:** fundo azul, "O aplicativo dos 300 mil fiscais" (`components/Abertura.jsx`), uma vez por visita.
- **Menu:** barra de baixo Início · Blog · Relatar · Tasks · Pontos (com brilho amarelo) · Painel; menu ☰ no topo com Meus serviços (antigo Início), protocolos, resolvidos, blog, painel e 193.
- **Boas-vindas:** uma tela (frase + Ativar GPS) e depois o Início em modo gancho (`#/inicio?gancho=1`): o mapa voa até a pessoa e os relatos a 2 km pingam um a um. Menu ☰ › Relatos perto de mim repete.
- **Início:** mapa primeiro (sempre aproxima nos 2 km da pessoa; relatos perto piscando), botão Relatar aqui e cartão de **pontos e nível de fiscal** (Vizinho atento › Fiscal do bairro › Fiscal de Cotia › Guardião de Cotia). Balão do relato com foto, Ver detalhes (`#/relato/:id` ou task) e Ver rota. Log de UX para o Felipe: [docs/log-ux-felipe.md](docs/log-ux-felipe.md).
- **Sem promessa de prêmio (01/12):** "cesta básica" saiu de todo o app; só "recompensa", sem dizer qual. Só prometer o que der para entregar. **Patrocinados de exemplo ficam** (Blog e Pontos, nomes genéricos, marcados): mostram ao cliente o patrocínio como fonte de renda.
- **Guia de primeira visita** (`components/Guia.jsx`): recorte iluminado + balão, sem tela azul, uma vez por aba, em Tasks, Blog e Pontos.
- **Relatar:** passo 1 categoria + carrossel de avisos (onde você está pelo GPS, o que acontece depois, ponto); passo 2 guia "O que a IA aceita" + 3 a 5 fotos; passo 3 revisão e envio. Local pelo **GPS do celular** na hora (o Android tira o GPS das fotos). Fora de Cotia, o envio é bloqueado. Rascunho no IndexedDB (não perde fotos se a página recarregar).
- **Câmera:** abre direto no celular, sem galeria (testado pelo grupo).
- **Tasks:** cartão com foto, rua e bairro (Nominatim, `services/lugar.js`), distância e uma frase. Só relatos reais `precisa_vizinhos`, lidos da planilha pelo servidor do app (`vite.planilha.js`, chave de leitura fica no PC). "Ver relato" → descrição da IA, como chegar (Google Maps a pé), progresso de **10 vizinhos**, confirmar com foto.
- **Fora do local:** a mais de 150 m do problema, um pop-up (`components/AvisoLocal.jsx`) avisa e oferece a rota, sem abrir a câmera. A margem do GPS conta até 100 m a favor. `VITE_RAIO_CONFIRMACAO` muda o raio. Para demonstrar a confirmação no pitch, é preciso estar perto do ponto ou aumentar o raio.
- **Resolvidos (Tasks):** resolvidos da base fictícia mais perto da pessoa, com foto do banco de treino, antes e depois (o "depois" é um selo Resolvido até haver foto da Prefeitura) e relatório automático: dias até o conserto, comparado com a média de Cotia da categoria, e linha Relatado › Validado › Resolvido.
- **Pontos:** como ganhar, cartela até a "recompensa" e recompensas de parceiros com nomes **genéricos** (Pizzaria/Atacado/Mercado Parceiro).
- **Blog:** notícias reais da Prefeitura com link (meio ambiente, saneamento, zeladoria e saúde), fotos de Cotia do Wikimedia Commons com crédito nas principais, patrocinados fictícios.
- **Relatório de IA (Blog):** previsão por bairro para o próximo mês, a manchete e os 3 pontos escritos pelo LLM no painel (`/painel/api/resumo/ultimo`; sem painel, textos fixos com o selo "Exemplo"), bairros com mais relatos e relatos por categoria. A previsão por bairro e os números são **fixos** em `services/adapters/mock.js`: se o painel ou a base mudar, atualizar à mão.

## Painel da secretaria (`dados/dashboard`)

- Páginas (abas com endereço próprio): **Mapa** `#/mapa` (modos Ocorrências: Calor/Pontos e Previsão: Onde vão surgir/Agravamento, e a tabela de onde os problemas vão surgir) (página inicial) | **Visão geral** `#/visao` (5 indicadores com tendência de 30 dias, evolução mensal relatos × chuva e categoria × gravidade em Chart.js, insights, bairros, resolvidos) | **Prioridades** `#/prioridades` (resumo de risco, fila por risco de agravar, método do modelo) | **Recusados pela IA**. Filtros na lateral valem para todas.
- Origem: **Reais | Reais + fictícios | Fictícios**.
- Situação: Em aberto (padrão), Aguardando vizinhos, Resolvidos.
- Mapa abre em **Pontos**. "Ver no mapa" destaca com etiqueta do protocolo; tocar abre a ficha com foto, o que a IA viu e crédito.
- "Últimos relatos recebidos" (reais) em tabela, na página Mapa.
- Base fictícia (`node dados/gerar_base.mjs`): 151 relatos, 40 em aberto, um foco por categoria (buraco Caucaia do Alto, descarte Parque Miguel Mirizola, esgoto Jardim Sandra, desmatamento mata perto da Ressaca), fotos de exemplo em `public/fotos` (créditos em `creditos.json`). Testes: 48 passando (`npm.cmd test`).
- **Previsão de agravamento** (João Marcos, 29/11): chance de cada relato aberto piorar em 30 dias, 6 meses e 2 anos, com faixa de incerteza. Fila ordenada por "Risco de agravar" (ou "Gravidade"), ficha com barras, fatores e explicação, modo **Agravamento** no mapa e cartão com o método. Modelo de Cox treinado em histórico simulado (`npm.cmd run gerar:historico`, `npm.cmd run treinar`). LLM gratuito (Groq `openai/gpt-oss-120b`, chave em `LLM_*` no `dados/dashboard/.env` do PC que roda o painel) escreve a explicação de cada relato ("Explicar com IA") e o "Resumo do dia" da Visão geral; um verificador descarta número que não veio dos dados; sem chave, texto automático. Detalhes em `dados/README.md`.
- **Previsão do próximo mês** (`src/analise.js`): 4 categorias por bairro, com alertas (via interditada, alagamento, queimada), no modo Previsão › **Onde vão surgir** da página Mapa. Buraco e esgoto seguem reta chuva × relatos; desmatamento, a época do ano; descarte, a média dos últimos 3 meses. A chuva prevista é **fictícia**; é uma estimativa simples, não um modelo validado. Dizer isso no pitch.

## Para depois

- **Guia de primeira visita no Painel** (pedido do Carlos, 01/12): fazer no painel da secretaria o mesmo esquema do app (`app/avisa-app/src/components/Guia.jsx`: recorte iluminado + balão curto, 2 a 3 passos por página, uma vez por aparelho). Deixado para depois porque o painel é mais complexo de explicar; começar por Mapa (modos e filtros), Visão geral e Prioridades.
- Confirmações dos vizinhos contam só no aparelho (suficiente para o piloto); falta a API e o `Code.gs` gravarem na planilha.
- Previsão: trocar a chuva fictícia por previsão do tempo real, validar o método com dados reais e ligar o relatório do app ao cálculo do painel. Há um plano (ainda não executado) em `dados/planejado.md`: dados reais de via, córrego, densidade e chuva, calibração do modelo de agravamento e preços com fonte.
- Fotos novas do Commons não entraram em `ia/fotos_teste` (níveis precisam de revisão do grupo).
- Encurtar o protocolo dos relatos reais (ex.: `AVS-2026-MX13ONTRVDPG0D`), que empurra a tabela do painel. Só visual.

## Links

- Repositório: https://github.com/dudumimimax-code/AVISA-AI
- Roadmap: https://claude.ai/artifact/Vw1mrht9PsUXWwVcp9LkxY
- Design da aba Blog: https://claude.ai/artifact/9ZxSRVRoNhmWDFjpmrqFoV
