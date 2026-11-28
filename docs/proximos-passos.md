# Próximos passos · IA do AVISA.AÍ

Estado em 28/11/2026: o módulo de IA ([ia/](../ia/README.md)) está pronto e testado com uma IA simulada (22 testes passando). A API `/analisar` sobe e responde. **Falta ligar o Claude de verdade**: nenhuma classificação real rodou ainda, porque o computador não tinha credencial da API.

## 1. Preparar um PC novo (Windows, sem WSL)

Tudo roda no PowerShell, sem WSL nem Linux.

1. Instale o [Git para Windows](https://git-scm.com/download/win) e o [Python 3.12 ou mais novo](https://www.python.org/downloads/windows/). No instalador do Python, marque **"Add python.exe to PATH"**.
2. Abra o PowerShell numa pasta de trabalho e baixe o projeto:

```powershell
git clone https://github.com/dudumimimax-code/AVISA-AI.git acessa-ai
```

```powershell
cd acessa-ai\ia
```

3. Crie o ambiente e instale as dependências:

```powershell
python -m venv .venv
```

```powershell
.venv\Scripts\python -m pip install -r requirements.txt
```

Os comandos usam `.venv\Scripts\python` direto, sem "ativar" o ambiente. Assim o Windows não bloqueia por política de execução de scripts.

4. Confira que está tudo certo (não gasta créditos):

```powershell
.venv\Scripts\python -m pytest
```

## 2. Ligar o Claude

Escolha um dos dois caminhos. Em ambos, a conta precisa ter créditos no console (platform.claude.com); uns US$ 5 bastam para testes e demo.

- **Recomendado: login pela CLI `ant`.** No console, em "Conectar-se à Claude API", escolha "Seu próprio computador" e siga a instalação e o login que a tela mostra. Nenhuma chave fica em arquivo, e o código não muda.
- **Alternativa: chave de API.** Crie a chave no console e guarde no seu usuário do Windows (vale para os próximos terminais abertos):

```powershell
setx ANTHROPIC_API_KEY "sua-chave"
```

Nunca coloque a chave em arquivo do projeto nem cole no chat.

Depois suba a API e teste mandando uma foto pelo navegador em <http://localhost:8000/docs>:

```powershell
.venv\Scripts\python -m uvicorn avisa_ia.api:app --reload --port 8000
```

Se a resposta vier com `erro_ia` preenchido, o motivo está escrito ali (chave ausente, sem créditos, sem internet).

## 3. Sprint 1 · sábado (frente IA)

| Tarefa | Com quem | Pronto quando |
| --- | --- | --- |
| Primeira classificação real com o Claude | Carlos | uma foto de buraco volta `confirmado_ia` com nível e justificativa |
| Base de teste em `ia/fotos_teste/<categoria>/` (5 fotos por categoria + falsas e fora do tema) | Maria | pastas preenchidas |
| Rodar `avaliar.py` e anotar o acerto por categoria | Carlos, Maria | tabela de acertos no grupo |
| Ajustar o prompt em `avisa_ia/classificador.py` e os limiares (0,8 / 0,7) pelos erros encontrados | Carlos, Maria | acerto aceitável nas 4 categorias |
| Passar o contrato de `/analisar` para o app | Carlos → Felipe | Felipe consegue enviar foto e ler `decisao` |

## 4. Sprint 2 · domingo de manhã (frente IA)

| Tarefa | Com quem | Pronto quando |
| --- | --- | --- |
| App chamando `/analisar` no fluxo de relato | Felipe, Carlos | foto tirada no app aparece com a decisão da IA |
| Gerar os dados do dashboard a partir dos relatos analisados (categoria, nível, local, data) | Carlos, João Marcos | relato validado vira ponto no mapa de calor |
| Fotos reserva + teste sem internet (a API já manda tudo para os vizinhos se o Claude falhar) | Maria | demo roda mesmo com a rede caindo |
| Ensaio da demo: foto entra, IA responde em segundos | Equipe | cabe no roteiro de 5 min do Deyvis |

## 5. Para combinar com a equipe

- **Base simulada:** está no plano do João Marcos no grafo e nas responsabilidades do Carlos. Decidir quem faz e em que formato o mapa de calor lê os dados.
- **Ideias em votação:** o antifraude já está pronto no código (foto repetida, GPS, data, sem metadados). Falta a equipe votar se ele entra na demo e decidir sobre as outras 3 ideias.
- **Esforço da IA:** está em "baixo" para responder rápido. Se o nível de gravidade errar muito na avaliação, subir com `setx AVISA_IA_ESFORCO medium`.
