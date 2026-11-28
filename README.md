# AVISA.AÍ

**População fotografa, IA valida, prefeitura age.**

Projeto do Hackathon FATEC Cotia — *Cotia Inteligente*.

## O problema

Cotia tem problemas urbanos e ambientais espalhados por todo o território — buracos, descarte irregular de lixo, esgoto a céu aberto e desmatamento — e pouca gente para fiscalizar (são apenas 3 guardas ambientais para a cidade inteira). O maior ativo da cidade é a sua população.

## A solução

Um app em que o cidadão fotografa e relata problemas. A IA analisa cada relato, a comunidade confirma e a prefeitura recebe tudo organizado e priorizado.

### Fluxo

1. **Relato (cidadão)**
   - Cadastro + localização
   - Foto + categoria (buraco, descarte irregular, esgoto, desmatamento)
   - Ganha pontos por task — 5/5 = cesta básica
2. **Validação (IA + comunidade)**
   - IA analisa foto + categoria: veracidade e gravidade (nível I, II, III)
   - App cria tasks para pessoas próximas confirmarem o relato
   - Vizinhos confirmam com nova foto
   - Validação por volume: várias confirmações = relato confirmado
3. **Ação (prefeitura)**
   - Dados validados enviados ao poder público
   - Protocolo digital gerado
   - Dashboard da secretaria: mapa de calor por categoria e nível
   - Modelo preditivo: IA aponta onde os problemas vão surgir

**Fase 2:** portal de notícias com matérias geradas pelos dados + IA e espaço para parceiros e patrocinadores.

## Estrutura do repositório

| Pasta | Conteúdo | Responsável |
|---|---|---|
| `app/` | App web do cidadão (telas, UX, acessibilidade) | Felipe Vieira, Carlos |
| `ia/` | Classificação de imagens, veracidade, nível, antifraude | Carlos, Maria |
| `dados/` | Base simulada, mapa de calor, modelo preditivo | João Marcos |
| `portal/` | Portal de notícias (mockup / fase 2) | Grubisich |
| `pitch/` | Roteiro, slides, financiamento | Deyvis |
| `docs/` | Documentação e decisões do projeto | Todos |

## Equipe

| Integrante | Foco |
|---|---|
| Carlos Eduardo | Uso de IA · idealizador do esqueleto |
| Felipe Vieira | Desenvolvimento e UX |
| Maria | Especialista em IA · integração |
| João Marcos | Insights e modelo preditivo |
| Grubisich | Portal de notícias |
| Deyvis | Pitch e financiamento |

## Grafo do projeto

O planejamento vivo (fluxo, ideias em votação e plano de cada integrante) está no [quadro compartilhado da equipe](https://claude.ai/artifact/QJupZnkkDwhPQtr1F8xtrg). Uma cópia de 28/11/2026 fica em [docs/grafo/](docs/grafo/README.md).

## IA e próximos passos

O módulo de visão computacional está em [ia/](ia/README.md). O que falta fazer, e como preparar um PC novo, está em [docs/proximos-passos.md](docs/proximos-passos.md).

## Roadmap

Sprints do hackathon e do piloto em [docs/roadmap.md](docs/roadmap.md). A versão viva, com o status das tarefas, é o [documento do roadmap](https://claude.ai/artifact/Vw1mrht9PsUXWwVcp9LkxY).
