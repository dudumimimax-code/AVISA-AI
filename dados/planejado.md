> **Status:** PLANEJADO, ainda não executado (29/11/2026). Fica para uma próxima etapa.

# Plano: dados reais, modelo calibrado e preços com fonte (AVISA.AÍ, pasta dados/)

## Contexto
Hoje via, córregos, densidade e chuva são simulados (`dados/modelo/territorio.mjs`, `CHUVA_MES` em `gerar_base.mjs` e `gerar_historico.mjs`). O modelo de Cox não tem calibração nem validação espacial, e a economia usa custos ilustrativos (`CUSTOS_REFERENCIA` em `dados/dashboard/src/preditivo.js`). A sessão segue os 3 trilhos nesta ordem, numa branch nova (`dados/dados-reais-precos`) com PR.

**Um aviso antes:** os desfechos (agravou ou não) continuam **simulados**, porque não existe histórico real de agravamento em Cotia. "Treinar com dados reais" quer dizer: as covariáveis passam a ser reais (via, córrego, densidade, chuva) e o desfecho continua vindo de `gerar_historico.mjs`. O painel e o README vão dizer isso com essas palavras.

## O que consegui conferir agora (testes rápidos de rede)
| Fonte | Funciona daqui? | Formato | Como entra |
|---|---|---|---|
| **OSM Overpass**: `highway` e `waterway` de Cotia | ✅ 8.857 ways | JSON → script de extração | Ver abaixo |
| **Open-Meteo Archive** (reanálise ERA5, diária) | ✅ | JSON | Chuva mensal real |
| **INMET** (API e zips históricos) | ❌ timeout | CSV | Só se voltar a responder |
| **IBGE geoftp**: grade estatística do Censo 2022 | ✅ responde | shapefile/gpkg | Densidade |

## Trilho 1: revisão dos dados (≈2–3 h)
A ideia é um script novo, `dados/territorio/baixar_territorio.mjs`, que roda **uma vez, online**, e grava arquivos pequenos versionados em `dados/territorio/`. Depois disso o resto funciona **offline**. Cada arquivo leva fonte, data de extração e licença.
- **Tipo de via (OSM, ODbL):** baixa as linhas `highway` de Cotia e grava só os segmentos simplificados (`vias_cotia.json`). A classe sai da tag: `primary`/`secondary`/`trunk` → arterial, `tertiary` → coletora, `residential`/`unclassified`/`service` → local. Em `territorio.mjs`, `tipoVia()` passa a pegar a via mais próxima (até ~60 m; sem via perto → `sem_via`). Para ficar rápido, um índice em grade de ~500 m. Desmatamento continua `sem_via`.
- **Córregos (OSM `waterway=stream|river`):** troca os 3 córregos ilustrativos de `CORREGOS` pelos traçados reais (`corregos_cotia.json`). `distanciaCorregoKm()` continua igual e passa a usar o mesmo índice em grade. Fico com o OSM e não com o BC250 do IBGE, que é escala 1:250 mil e grosso demais para o corte de 300 m. Se der tempo, comparo com a ANA ou o DataGEO só para checar.
- **Densidade (IBGE Censo 2022, grade estatística):** tento a grade de 200 m/1 km com população de 2022 e recorto Cotia num script. Leio o shapefile em JS puro, sem dependência nova. O cálculo passa a ser **por ponto** (densidade da célula), não mais por bairro. `DENSIDADE` vira `densidade_cotia.json` e o corte `ADENSADO = 4000` fica. **Plano B**, se a grade não sair em ~45 min: população por setor censitário (CSV de agregados 2022) somada por bairro mais próximo, com a área do bairro. Se nada disso der certo, fica simulado e rotulado.
- **Chuva (Open-Meteo/ERA5 no centro de Cotia):** série diária dez/2022 a nov/2026 vira `chuva_cotia.json` (mensal + diária). Rotulo como "reanálise ERA5 via Open-Meteo (estimativa de grade ~10 km, não é pluviômetro)". O INMET não respondeu e o CEMADEN exige formulário, então ficam no README como fontes preferíveis. A previsão de dez/2026 usa a média real dos dezembros da série (normal climatológica), também rotulada.
- **Base do painel (`gerar_base.mjs`), sem quebrar a sequência aleatória:**
  - Chuva: os sorteios de `acaso()` dos dias de chuva continuam acontecendo na mesma quantidade, só que os valores são descartados e entram os mm reais do dia. Mudar a chuva muda a quantidade de relatos por mês, mas o teste espera de 120 a 220 e confiro.
  - Linha "em aberto": hoje ela sobe porque a base começa sem estoque e fecha mais os antigos. Mexo só nas constantes `FECHA_ANTIGO`/`FECHA_RECENTE` e no limiar de idade, que não mudam quantas vezes `acaso()` é chamado. Também acrescento um estoque inicial de relatos abertos de nov/2025 com um gerador próprio (`SEMENTE + 4`), como já é feito com `acasoFoco` e `acasoMata`. Confiro no gráfico que a linha fica estável.
  - Confiro se a base (dez/25–nov/26) e o histórico (dez/22–nov/25) usam a mesma chuva e a mesma geografia.
- `gerar_historico.mjs` passa a usar a chuva real e o território real, e o desfecho continua simulado.

## Trilho 2: modelo preditivo (≈2 h)
Tudo em `treinar_modelo.mjs` e num `dados/modelo/avaliacao.mjs` novo, em JS puro, reaproveitando `ajustarCox`, `chanceAgravar` e `indiceC` de `cox.mjs`.
1. **Antes:** rodo o treino atual e guardo as métricas (C 0,642 e as razões de risco).
2. **Calibração por horizonte (30 d, 6 m, 2 a):** Brier com pesos IPCW (censura via Kaplan-Meier) e curva de calibração por decis (previsto × observado pelo KM de cada decil), no conjunto de teste temporal. Isso vai para `modelo_risco.json` em `validacao.calibracao`.
3. **Riscos proporcionais:** resíduos de Schoenfeld por covariável e correlação com log(t), com p-valor aproximado. Vai para `validacao.riscos_proporcionais`. Se alguma variável violar, registro e comento, sem remendar.
4. **Efeitos por categoria:** interações via×buraco e córrego×(esgoto, descarte). No histórico atual os efeitos verdadeiros são iguais para todas as categorias, então um teste "achou interação" seria circular. Proposta: passar o `BETA_VERDADEIRO` da simulação a ser por categoria (via pesa só em buraco, córrego em esgoto e descarte), deixando isso **documentado como premissa da simulação**. Assim o modelo com interação é comparado ao sem interação por C, Brier e AIC, e fica o que ganhar.
5. **Validação espacial:** leave-one-bairro-out com os 12 bairros, mostrando o C médio e o pior bairro, ao lado da temporal.
6. **Depois:** tabela antes/depois (C temporal, C espacial, Brier por horizonte, razões de risco) no README e na resposta final. O teste `C > 0,6` continua.
7. Painel: o card de "confiabilidade do modelo" ganha Brier e calibração (gráfico pequeno de calibração no Chart.js). A IA continua só explicando, e os números que ela pode citar vêm do JSON, com os guarda-corpos de `explicar.mjs` intactos.

## Trilho 3: preços com fonte (≈1,5–2 h, depende do que as fontes liberarem)
Pesquisa pelo Firecrawl/web. Para cada categoria, o custo de **atender agora** × **depois de agravar**:
- **Buraco:** SINAPI (Caixa, SP, mês mais recente, desonerado) para a composição de remendo/tapa-buraco com CBUQ (R$/m²) × fresagem + recapeamento (R$/m²), conferida com a tabela SIURB (Infraestrutura) da PMSP. Premissas: área por nível (ex.: I = 1 m², II = 3 m², III = 10 m²), e no agravado a recuperação de um trecho (ex.: 7 m × 15 m).
- **Descarte irregular:** contrato ou licitação de Cotia (portal da transparência/PNCP) para remoção de entulho (R$/t ou R$/m³) ou SIURB "remoção de entulho", × ponto crônico (limpeza recorrente + caçamba). Premissa de m³ por nível.
- **Esgoto:** SINAPI/SIURB para conserto de ramal ou rede (R$/m) × reparo de erosão ou galeria. Verifico se a Sabesp tem tabela pública de serviços. A observação de que o custo é da concessionária, e não da prefeitura, entra no README.
- **Desmatamento:** custo de PRAD/restauração em R$/ha (ex.: referências da SMA-SP/Resolução SMA ou estudos como o do WRI/Agroicone), × área por nível em ha.
- O resultado sai como custo por ocorrência e, se fizer sentido, por nível. `CUSTOS_REFERENCIA` passa a ter a forma `{ atender, agravado, fonte, data, premissa }`. **Número sem fonte não muda**: o que eu não achar continua marcado como ilustrativo. Fonte, data e premissas ficam registradas em `dados/README.md`.

## Arquivos principais
`dados/modelo/territorio.mjs`, `dados/territorio/*` (novo), `dados/gerar_base.mjs`, `dados/gerar_historico.mjs`, `dados/treinar_modelo.mjs`, `dados/modelo/avaliacao.mjs` (novo), `dados/modelo_risco.json`, `dados/dashboard/src/preditivo.js` e as páginas do painel que mostram economia e confiabilidade, `dados/dashboard/test/*`, `dados/README.md`.

## Verificação
- `npm.cmd test` em `dados/dashboard` (48 hoje), mais os novos testes: via e córrego reais em pontos conhecidos (ex.: a Rodovia Raposo Tavares sai arterial), Brier dentro de [0, 1], determinismo de `gerar_base` (mesma semente gera o mesmo arquivo, de 120 a 220 relatos), leave-one-bairro-out.
- `npm.cmd run gerar`, `gerar:historico` e `treinar`, comparando as métricas antes/depois.
- Navegador (Chrome): Visão geral (linha "em aberto" e chuva rotulada), Mapa, Prioridades (ficha com via/córrego/densidade reais e a explicação da IA) e o card de economia com as fontes.
- Commits pequenos por trilho, depois o PR. Nada é apagado sem perguntar.

## Fora do escopo / ficam simulados
Desfecho de agravamento (simulado). Pesos de bairro e focos do gerador (simulados). INMET/CEMADEN só se responderem.
