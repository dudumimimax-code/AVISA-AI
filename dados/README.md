# Dados e dashboard · AVISA.AÍ

Painel da secretaria com **dados fictícios** de Cotia: indicadores, mapa de calor, relatos por bairro, fila de atendimento, problemas resolvidos, previsão de buracos e 3 insights.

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

Uma reta entre chuva mensal e relatos de buraco na cidade, aplicada à chuva prevista (fictícia) do mês seguinte e repartida pela fatia de cada bairro no histórico. É uma estimativa simples, não um modelo validado.

## Próximo passo

Trocar a base simulada pelos relatos analisados pela IA (`/analisar`), mantendo os mesmos campos.
