# Roadmap AVISA.AÍ

Cópia de 28/11/2026. A versão viva, onde a equipe marca o status das tarefas, é o [documento do roadmap](https://claude.ai/artifact/Vw1mrht9PsUXWwVcp9LkxY). O plano de cada integrante vem do [grafo da equipe](grafo/README.md).

O AVISA.AÍ avança em sprints: dois no fim de semana do hackathon para chegar à demo, e quatro de duas semanas para o piloto com a Prefeitura de Cotia. A escala para a cidade toda fica no backlog da Fase 3.

## Sprints em uma olhada

```
Hackathon · este fim de semana     Piloto · sprints de 2 semanas                     Fase 3
[Sprint 1]  [Sprint 2]   ◇   [Sprint 3]  [Sprint 4]   [Sprint 5]  [Sprint 6]   ◇   [Backlog]
Esqueleto   Integração       Preparar    IA com       Piloto      Medir e          Escala +
sábado      e pitch          o piloto    fotos reais  no ar       decidir          portal
                         Prefeitura                                         Metas do piloto
                       aceita o piloto                                         batidas
```

O Sprint 3 só começa quando a prefeitura aceitar o piloto, e a escala só entra quando o piloto bater as metas.

## Sprint 1 · Sábado — Esqueleto rodando

**Objetivo:** cada frente com sua primeira versão funcionando isolada. **Pronto quando:** uma foto entra no app, a IA devolve categoria e nível, e a base simulada aparece no mapa.

| Integrante | Tarefa |
| --- | --- |
| Equipe | Votar as 4 ideias novas do grafo e decidir quais entram na demo |
| Carlos | Esqueleto do projeto: estrutura e ligação entre as frentes |
| Carlos | Prompt de classificação: foto + categoria entram, sai JSON com categoria, veracidade e nível I/II/III |
| Carlos | Regra de veracidade: confiança baixa vira task para os vizinhos |
| Felipe Vieira | Estrutura do app focada na experiência do usuário |
| Felipe Vieira | Tela de relato: botão grande "Tirar foto", categorias com ícones, envio em 3 toques |
| Felipe Vieira | Tela de tasks: relatos próximos para confirmar com nova foto |
| Felipe Vieira | Tela de pontos: barra de progresso até a cesta básica |
| Maria | Base de teste: 5 fotos por categoria + algumas falsas ou fora do tema |
| Maria | Medir acertos da IA e ajustar o prompt com o Carlos |
| João Marcos | Base simulada: ~300 relatos com bairro, categoria, nível, data e chuva |
| João Marcos | Mapa de calor por categoria (ex.: Leaflet + heatmap) |
| Grubisich | Pauta automática: insight do dashboard vira manchete |
| Grubisich | Formato da matéria: título, mapa, números do mês, o que a prefeitura resolveu |
| Deyvis | Modelo de financiamento com patrocinadores |
| Deyvis | Roteiro de 5 min: problema → solução → demo ao vivo → impacto → próximos passos |

## Sprint 2 · Domingo de manhã — Integração e pitch

**Objetivo:** juntar as frentes num fluxo só e ensaiar. **Pronto quando:** a demo roda do relato ao mapa sem travar, e o pitch cabe em 5 minutos cronometrados.

| Integrante | Tarefa |
| --- | --- |
| Carlos | Ligar a resposta da IA ao protocolo e ao ponto no mapa de calor |
| Carlos | Demo: foto entra, IA responde em segundos |
| Felipe Vieira | Fluxo completo rodando no app para a demo |
| Maria | Antifraude: foto repetida (hash) e fora do tema, se aprovado na votação |
| Maria | Fotos reserva para a demo não depender da internet |
| João Marcos | Previsão simples: chuva + histórico de buracos = bairros em risco |
| João Marcos | 3 insights em texto gerados por IA para o dashboard e o portal |
| Grubisich | Espaço de patrocinadores: banner dos mercados que doam as cestas |
| Grubisich | Tela do portal pronta para o slide de Fase 2 |
| Deyvis | Respostas para a banca: fraude, custo, quem mantém, privacidade |
| Deyvis | Slides + ensaio cronometrado com a equipe |

## Sprints 3 a 6 · Piloto com a prefeitura

Sprints de 2 semanas, a partir do aceite da prefeitura. O objetivo é provar, em um ou dois bairros, que relatos validados pela comunidade chegam mais rápido e mais certos à secretaria.

| Sprint | Objetivo | Entregas |
| --- | --- | --- |
| **Sprint 3** | Preparar o piloto | Bairros e 2 categorias escolhidos, termo de uso e LGPD, pedido formal do login gov.br, primeiro patrocinador das cestas |
| **Sprint 4** | IA com fotos reais | Fotos do piloto revisadas pela equipe e pelos guardas ambientais, IA ajustada, número de confirmações por nível definido |
| **Sprint 5** | Piloto no ar | Moradores dos bairros usando o app, protocolo chegando ao canal da secretaria, recompensas entregues |
| **Sprint 6** | Medir e decidir | Relatos por semana, % confirmados, acerto da IA, tempo entre relato e ação; decisão de escalar |

## Backlog · Fase 3 — Escala e portal de notícias

Meta: a cidade inteira e as quatro categorias, com o projeto se pagando por parceiros.

- Todas as categorias e todos os bairros de Cotia
- Modelo preditivo em uso: a secretaria planeja rondas pelos pontos onde a IA prevê novos problemas
- Portal de notícias no ar, com matérias geradas pelos dados + IA e espaço para parceiros e patrocinadores
- Modelo de financiamento fechado: patrocínio, convênio com a prefeitura ou ambos
- Base para levar o AVISA.AÍ a outros municípios

## Riscos e plano B

| Risco | Plano B |
| --- | --- |
| A IA erra muito com poucas fotos de treino | Usar um modelo de visão pronto via API na demo; treinar o próprio modelo só no piloto |
| Integração ponta a ponta não fica pronta | Demo com dados simulados e um vídeo gravado do fluxo como reserva |
| Fraude para ganhar pontos | Pontos só após confirmação por vizinhos + checagem de foto repetida e local |
| Pouca adesão dos moradores | Recompensa visível (cesta básica) e parceria com associações de bairro |
| Prefeitura não adota o painel | Começar pelo protocolo digital, que não exige mudar a rotina da secretaria |

## Perguntas em aberto

- [ ] Quem paga a cesta básica?
- [ ] Quantas confirmações validam um relato?
- [ ] De onde vêm os números do pitch (33% sem saneamento, 3 guardas)?
- [ ] A base simulada está no plano do João Marcos e nas responsabilidades do Carlos: quem faz?
- [ ] Quais ideias em votação entram na demo?
