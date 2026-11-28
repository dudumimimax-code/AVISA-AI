# Grafo AVISA.AÍ

Cópia do quadro da equipe, exportada em 28/11/2026. O original, que continua sendo a versão viva, está em <https://claude.ai/artifact/QJupZnkkDwhPQtr1F8xtrg>. Os dados brutos ficam em [grafo.json](grafo.json).

**AVISA.AÍ** — População fotografa, IA valida, prefeitura age.

## Legenda

- Aprovado · núcleo do projeto (travado)
- Ideia nova · aguardando votos
- Fase 2 · fora da demo
- Tarefas de cada integrante

**Como editar**
1. Ideia nova: bloco amarelo em "Ideias novas", com seu nome.
2. Vote colando um sticker de rosto na ideia.
3. Maioria da equipe aprovou? Mova para o fluxo e pinte de verde.
4. Blocos verdes estão travados: só destrave combinando no grupo.

## Fluxo aprovado

### 1 · Relato (o cidadão no app)

1. Cadastro + localização pelo CEP
2. Foto + categoria — (buraco, descarte irregular, esgoto, desmatamento)
3. Ganha pontos por task — 5/5 = cesta básica

### 2 · Validação (IA + comunidade)

1. **IA** analisa foto + categoria: veracidade e gravidade (nível I, II, III)
2. App cria tasks para pessoas próximas confirmarem
3. Vizinhos confirmam com nova foto
4. Validação por volume: várias confirmações = relato confirmado

### 3 · Ação (prefeitura)

1. Dados validados enviados ao poder público
2. Protocolo digital gerado
3. Dashboard da secretaria: mapa de calor por categoria e nível
4. Modelo preditivo: **IA** aponta onde os problemas vão surgir

## Ideias novas · votem aqui

- Localização por GPS da foto, não só CEP (o CEP cobre a rua toda) — *por Claude*
- IA antifraude: barra foto repetida, da internet ou fora do tema — *por Claude*
- Cidadão acompanha o protocolo até "resolvido" — *por Claude*
- IA confirma o conserto pela foto do local resolvido — *por Claude*
- Sua ideia aqui — *por (seu nome)*

## Fase 2 · depois do hackathon

- Portal de notícias: matérias geradas pelos dados + IA e notícias de parceiros e patrocinadores
- Login pelo GOV - Requer solicitação Formal

## Perguntas em aberto

- Quem paga a cesta básica? *(sem resposta)*
- Quantas confirmações validam um relato? *(sem resposta)*
- De onde vêm os números (33% sem saneamento, 3 guardas)? *(sem resposta)*

## Equipe e tarefas · Sabado é pra valer

### Carlos · Uso de IA
*Ideia: o esqueleto do AVISA.AÍ*
- Definir o fluxo da IA: categoria, veracidade e nível I/II/III
- Escrever com a Maria as regras e prompts de classificação
- Ligar a resposta da IA ao protocolo e ao dashboard
- Guardião do verde: decide o que entra no fluxo

**Plano · Carlos**

1. **Desenvolvimento do Esqueleto**
2. **Prompt de classificação** — foto + categoria entram; sai JSON com categoria, veracidade, nível ; buraco, descarte, esgoto, desmatamento · I leve, II médio, III urgente
3. **Regra de veracidade** — confiança baixa → vira task para vizinhos confirmarem
4. **Ligar ao protocolo** — relato validado gera nº de protocolo e ponto no mapa de calor
5. **Entrega** — foto entra, IA responde em segundos na demo

### Felipe Vieira · Dev e UX
*Ajuda o Carlos no esqueleto*
- Telas: cadastro, foto + categoria, tasks de confirmação, pontos
- Acessibilidade: poucos passos, botões grandes, bom contraste
- Deixar o fluxo completo rodando para a demo

**Plano · Felipe Vieira**

1. **Desenvolvimento do Esqueleto focado em experiência do Usuari**
2. **Pensar no funcionamento e estrutura do aplicativo**
3. **Tela de relato** — botão grande "Tirar foto", categorias com ícones, envio em 3 toques
4. **Tela de tasks** — lista de relatos próximos para confirmar com nova foto
5. **Tela de pontos** — barra de progresso 3/5 até a cesta básica

### Maria · Especialista em IA
*Integração da IA no projeto*
- Escolher e integrar o modelo de visão (API)
- Testar com fotos reais de Cotia: buraco, lixo, esgoto
- Antifraude e duplicatas, se aprovados
- Separar fotos de teste reserva para a demo não falhar

**Plano · Maria**

1. **Especialista em IA**
2. **Base de teste** — 5 fotos por categoria + algumas falsas ou fora do tema
3. **Medir acertos** — quantas a IA acertou? ajustar o prompt com o Carlos
4. **Antifraude** — foto repetida (hash da imagem) e foto fora do tema
5. **Entrega** — IA integrada + fotos reserva se a internet falhar

### João Marcos · Insights e preditivo
*Ideia: insights por IA via modelo preditivo*
- Montar base simulada de relatos por bairro de Cotia
- Mapa de calor + previsão simples de onde surgem problemas
- Gerar textos de insight que alimentam o portal de notícias

**Plano · João Marcos**

1. **Dashboard com** — **Insights e preditivo**
2. **Base simulada** — ~300 relatos com bairro, categoria, nível, data e chuva
3. **Mapa de calor** — pontos por categoria no mapa (ex.: Leaflet + heatmap)
4. **Previsão simples** — mais chuva + histórico de buracos = bairros em risco no mês
5. **Entrega** — 3 insights em texto gerados por IA para dashboard e portal

### Grubisich · Portal de notícias
*Ideia: o portal de notícias*
- Definir o formato: matérias dos dados + IA e espaço de patrocinadores
- Mockup de 1 tela do portal para o pitch
- Alinhar com o João os insights que viram notícia e com o Deyvis os patrocinadores

**Plano · Grubisich**

1. **Portal de Noticias**
2. **Pauta automática** — insight do Dashboard vira manchete da semana
3. **Formato da matéria** — título, mapa, números do mês, o que a prefeitura resolveu
4. **Espaço de patrocinadores** — banner dos mercados parceiros que doam as cestas
5. **Entrega** — tela do portal pronta para o slide de Fase 2

### Deyvis · Pitch e financiamento
*Ideias: bonificação, patrocínio, melhorias*
- Roteiro: problema com fontes, solução, demo, impacto
- Modelo de financiamento: cesta básica e patrocinadores no portal
- Responder as perguntas em aberto
- Montar os slides

**Plano · Deyvis**

1. **Pitch e financiamento**
2. **Financiamento** — Patrocinadores
3. **Roteiro de 5 min** — problema → solução → demo ao vivo → impacto → próximos passos
4. **Perguntas da banca** — fraude, custo, quem mantém, privacidade dos dados
5. **Entrega** — slides + ensaio cronometrado domingo de manhã
