# Dados e dashboard · AVISA.AÍ

Painel da secretaria com **dados fictícios** de Cotia, em três páginas: **Visão geral** (o que aconteceu: indicadores com tendência, evolução mensal relatos × chuva, categorias, bairros, resolvidos e insights), **Mapa** (onde está e onde vai estar: ocorrências e previsões) e **Prioridades** (o que fazer primeiro: fila pelo risco de agravar, com previsão e explicação por IA na ficha). Os gráficos usam Chart.js.

Nenhum número representa a situação real do município.

## Rodar

Precisa do Node.js 18 ou mais novo. No PowerShell, dentro de `dados\dashboard`:

```powershell
npm install
```

```powershell
npm run dev
```

Abra <http://localhost:5180>. O fundo do mapa vem do OpenStreetMap e precisa de internet; sem ela, o contorno de Cotia, os pontos, o calor e os nomes dos bairros continuam aparecendo.

Testes das contas do painel:

```powershell
npm test
```

## Base simulada

| Arquivo | O que é |
| --- | --- |
| `gerar_base.mjs` | gera a base; semente fixa, então o resultado é sempre o mesmo |
| `base_simulada.json` | relatos, bairros e chuva mensal (lido pelo painel) |
| `base_simulada.csv` | os mesmos relatos, para abrir em planilha |
| `limite/florestas.mjs` | áreas de mata aproximadas, marcadas à mão, onde cai a maior parte do desmatamento |
| `limite/cotia_limite.geojson` | limite oficial do município 3513009 ([API de malhas do IBGE](https://servicodados.ibge.gov.br/api/docs/malhas?versao=3), qualidade máxima, baixado em 28/11/2026) |

Para mudar volumes, chuva ou bairros, edite `gerar_base.mjs` e rode `npm run gerar` em `dados\dashboard`.

Campos de cada relato: `id`, `protocolo`, `categoria` (os mesmos nomes da [API da IA](../ia/README.md)), `nivel` (1 a 3), `bairro`, `lat`, `lon`, `data`, `chuva_mm_7d`, `status` (`aguardando`, `confirmado`, `em_atendimento`, `resolvido`, `rejeitado`), `validado_por` (`ia` ou `vizinhos`), `confirmacoes`, `resolvido_em`.

## O que é inventado

- Todos os relatos, a chuva, os prazos e os volumes por bairro.
- Os padrões foram colocados de propósito na base (mais buraco com chuva, mais queimada na seca). Os insights só os redescobrem: servem para demonstrar o painel, não para concluir algo sobre Cotia.
- As coordenadas dos bairros são aproximadas (© colaboradores do OpenStreetMap); os pontos são espalhados em até 3 km de cada centro, dentro do limite de Cotia e sempre mais perto do próprio bairro. A exceção é o desmatamento: cerca de 90% cai nas áreas de mata, e o relato recebe o bairro mais próximo.

## Previsão

O painel tem duas previsões, que respondem perguntas diferentes:

| Pergunta | Onde | Método |
| --- | --- | --- |
| **Onde os problemas vão surgir** no próximo mês? | cartão "Onde os problemas vão surgir" e modo **Previsão** do mapa | retas chuva × relatos (buraco, esgoto), época do ano (desmatamento) e média recente (descarte), repartidas por bairro (`prever()` em `analise.js`) |
| **Quanto cada relato aberto pode piorar** em 30 dias, 6 meses e 2 anos? | coluna e ordem "Risco de agravar" da fila, ficha do relato, cartão "Previsão de agravamento" e modo **Agravamento** do mapa | modelo de sobrevivência de Cox (abaixo) |

### Previsão de agravamento (modelo de Cox)

**O que é "agravar"** (`modelo/covariaveis.mjs`):

| Categoria | Agravar significa |
| --- | --- |
| Buraco | virar cratera ou causar interdição da via |
| Descarte irregular | virar ponto crônico de lixo ou entupir a drenagem |
| Esgoto | causar erosão, alagamento ou contaminar o córrego |
| Desmatamento | virar queimada que se espalha ou ampliar a área desmatada |

**Variáveis**, todas conhecidas no dia do relato (nada do futuro entra):

- gravidade dada pela IA (II e III comparados com I);
- clima desfavorável: chuva do mês em centenas de mm; para desmatamento, a falta de chuva (seca);
- reincidência: relatos da mesma categoria a até 400 m no último ano (entra como log(1 + n));
- **características do local** (`modelo/territorio.mjs`), **simuladas** porque o projeto não tem cadastro real de vias, córregos e população por bairro:
  - tipo de via: arterial (1), coletora (0,5), local ou mata (0), sorteado de forma fixa por célula de ~500 m, com mais vias arteriais perto do centro dos bairros;
  - perto de córrego: a até 300 m de 3 cursos d'água de **traçado ilustrativo** (não é a hidrografia oficial), desenhados no modo Agravamento do mapa;
  - bairro adensado: 4.000 hab/km² ou mais, com densidades de referência por bairro (não são dados do IBGE).

  Como saem só da posição, o histórico, a base do painel e os relatos reais recebem os mesmos valores para o mesmo ponto. Com dados reais, basta trocar `territorio.mjs` pelo cadastro viário, pela hidrografia e pelo censo, e treinar de novo.

**Método.** Cox de riscos proporcionais, com um risco base separado por categoria (estratificado), em JavaScript puro (`modelo/cox.mjs`, Newton-Raphson, empates de Breslow). Ele trata quem foi **consertado antes de piorar** ou ainda está **em observação** como caso censurado, em vez de "não piorou", o que evitaria subestimar o risco. A chance mostrada é condicional: o relato está aberto há N dias sem piorar, e a pergunta é se ele piora nos próximos 30 dias, 6 meses ou 2 anos a partir de hoje.

- Incerteza: 60 reamostragens (bootstrap); a ficha mostra a faixa de 5% a 95%.
- Validação temporal: treina até mai/2025 e mede de jun a nov/2025 (índice C no `modelo_risco.json`; 0,5 seria sorteio).
- Classes: alto ≥ 50% em 6 meses, médio ≥ 25%, baixo abaixo disso.

**Arquivos e comandos** (em `dados\dashboard`):

| Arquivo | O que é | Comando |
| --- | --- | --- |
| `gerar_historico.mjs` → `historico_agravamento.json` | 3.000 relatos simulados de dez/2022 a nov/2025, com o desfecho de cada um | `npm run gerar:historico` |
| `treinar_modelo.mjs` → `modelo_risco.json` | pesos, risco base, bootstrap e validação, lidos pelo painel | `npm run treinar` |
| `dashboard/src/preditivo.js` | aplica o modelo aos relatos em aberto e monta a explicação | — |

### Economia estimada (custo de esperar)

Para cada relato em aberto: economia = chance de agravar em 6 meses × (custo de atender depois de agravar − custo de atender agora). A soma aparece no topo da página Prioridades e no "Resumo do dia" da Visão geral, e a fila pode ser ordenada por ela.

Os custos por categoria (`CUSTOS_REFERENCIA` em `dashboard/src/preditivo.js`) são **valores de referência ilustrativos, não preços da Prefeitura**. Dá para editá-los na tela (Prioridades → "Premissas de custo") e simular outros cenários. Antes de citar um valor no pitch, trocar pelos custos reais de contratos ou da tabela da secretaria.

### Explicação por IA

O modelo estatístico calcula as chances; um LLM gratuito (Gemini ou Groq) só **explica** o fenômeno, a evolução por prazo, a prioridade e a ação recomendada. O botão "Explicar com IA" na ficha chama `POST /api/explicar`, servido pelo Vite do painel (`dashboard/servidor/explicar.mjs`), então a chave nunca vai para o navegador.

- Configurar em `dados/dashboard/.env`: `LLM_PROVEDOR` (`groq`, padrão e mais estável, ou `gemini`), `LLM_CHAVE` e, se quiser, `LLM_MODELO` (Groq: `openai/gpt-oss-120b` por padrão). Reiniciar o painel.
- Sem chave, com erro ou no limite gratuito, a ficha mantém o texto automático (regras em `preditivo.js`) e diz o motivo.
- O pedido leva a classe de risco, os fatores, as características do local, a **ação-base** do sistema e **quem atende** (prefeitura ou concessionária). O LLM explica o fenômeno e detalha a ação; a prioridade tem de começar pela classe calculada.
- Guarda-corpo: se o texto trouxer **qualquer número** que não está no pedido (porcentagem, prazo, custo, quantidade), a resposta é descartada; o servidor tenta mais uma vez e, se falhar de novo, a ficha usa o texto automático.
- Testado em 29/11/2026 com Groq (`openai/gpt-oss-120b`): cerca de 1 s por explicação, nas 4 categorias.

### Resumo do dia (LLM)

No topo da Visão geral, o LLM escreve uma manchete e 3 pontos com ação para o secretário (`POST /api/resumo`).

- O painel junta os fatos da **cidade inteira** (não seguem os filtros) em `dashboard/src/resumo.js`: indicadores, comparação com 30 dias atrás, fila e risco, bairros com mais risco, fluxo do último mês, funil e previsão do próximo mês. A direção de cada tendência já vai escrita ("subiu: piorou", "estável") para o LLM não inverter.
- Mesmos guarda-corpos da explicação: número fora dos fatos descarta a resposta; também são barrados urgência inventada ("imediatamente", "ainda hoje") e nomes de campo copiados. Uma segunda tentativa; se falhar, fica o resumo automático (os 3 insights).
- O servidor guarda o resumo por versão dos fatos e junta pedidos iguais simultâneos: abrir a página de novo não gasta outra chamada.
- O custo de esperar fica num cartão fixo ao lado, com o valor exato e o link para as premissas.
- **Portal (app do cidadão):** o último resumo fica disponível em `GET /api/resumo/ultimo` (pelo túnel: `/painel/api/resumo/ultimo`). O "Relatório de IA" do Blog (`app/avisa-app/src/screens/RelatorioIA.jsx`) mostra a mesma manchete e os mesmos 3 pontos. Se ninguém abriu o painel ainda, o servidor gera o resumo a partir da base; se o painel estiver fora do ar, o app mostra os textos fixos com o selo "Exemplo", não "Gerado por IA".
- Limite de 20 pedidos por minuto e cache por relato, para proteger a cota gratuita (o túnel deixa o painel público).

### Limites e próximos passos

- **Dados fictícios.** O histórico foi simulado com efeitos conhecidos (estão em `historico_agravamento.json`), e o teste confere que o Cox os redescobre. Com o histórico real da prefeitura, o mesmo código aprende os pesos reais.
- **Viés de notificação:** bairros mais populosos geram mais relatos, não necessariamente mais problemas. A reincidência pode refletir isso; com dados reais, separar a frequência de relatos da taxa real de agravamento (por exemplo, com variáveis físicas da via).
- Evoluções: tipo de via e declividade como variáveis, validação por região (GroupKFold espacial), modelos não lineares calibrados (gradient boosting de sobrevivência), explicação por SHAP e efeitos entre trechos vizinhos (grafos da rede viária e de drenagem).

## Próximo passo

Trocar a base simulada pelos relatos analisados pela IA (`/analisar`), mantendo os mesmos campos.
