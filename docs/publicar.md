# Publicar o AVISA.AÍ (GitHub Pages + Render)

Protótipo com link fixo, que funciona com o PC desligado:

```
Celular ─► App (GitHub Pages) ─► API da IA (Render, Haiku) ─► Planilha Google (Apps Script)
                                          ▲                          │
             Tasks e confirmações ────────┘                          │
Painel da secretaria (GitHub Pages /painel/) ◄── lê a cada 20 s ─────┘
```

- **App:** https://dudumimimax-code.github.io/AVISA-AI/
- **Painel:** https://dudumimimax-code.github.io/AVISA-AI/painel/
- Relato novo, confirmação de vizinho ou mudança de `status` na planilha aparecem no painel em até 20 s, sem publicar de novo.

Ordem: planilha → Render → GitHub. Nenhuma chave vai para o Git nem para o chat.

## 1 · Planilha (Apps Script)

Se a planilha já existe: abra **Extensões > Apps Script**, cole o [Code.gs](../planilha/Code.gs) novo (agora com confirmações dos vizinhos e leitura de foto), salve, rode `setup` e publique em **Implantar > Gerenciar implantações > editar > Nova versão** (a URL `/exec` continua a mesma).

Se não existe: siga os passos 1 e 2 de [planilha/README.md](../planilha/README.md).

Anote: URL `/exec`, `CHAVE_GRAVACAO` e `CHAVE_LEITURA` (função `mostrarChaves`).

## 2 · IA no Render (grátis)

1. Crie a chave da API em https://console.anthropic.com (Settings > API Keys) e coloque alguns dólares de crédito. Com o Haiku, 1.000 relatos custam cerca de US$ 0,60 (1 foto); com 3 a 5 fotos, um pouco mais.
2. Entre em https://render.com com a conta do GitHub.
3. **New > Blueprint** e escolha o repositório `AVISA-AI`. O Render lê o [render.yaml](../render.yaml) e pede os valores:

   | Variável | Valor |
   | --- | --- |
   | `ANTHROPIC_API_KEY` | chave do passo 1 |
   | `AVISA_PLANILHA_URL` | URL `/exec` |
   | `AVISA_PLANILHA_CHAVE` | `CHAVE_GRAVACAO` |
   | `AVISA_PLANILHA_LEITURA` | `CHAVE_LEITURA` |

   `AVISA_CHAVE_LANCAMENTO` é gerada sozinha; o modelo já vem como `claude-haiku-5-5`.
4. Espere o deploy e abra `https://avisa-ia.onrender.com/saude` (o nome pode variar; use o que o Render mostrar). Deve aparecer `{"ok":true}`.
5. Em **Environment**, copie o valor de `AVISA_CHAVE_LANCAMENTO`: ele vai no link do app.

## 3 · GitHub Pages

1. No repositório: **Settings > Pages > Source: GitHub Actions**.
2. **Settings > Secrets and variables > Actions > aba Variables > New repository variable**:

   | Variável | Valor |
   | --- | --- |
   | `AVISA_API_URL` | URL do Render, sem `/` no fim |
   | `AVISA_PLANILHA_URL` | URL `/exec` |
   | `AVISA_PLANILHA_LEITURA` | `CHAVE_LEITURA` |

3. **Actions > App no GitHub Pages > Run workflow**. Em uns 2 minutos o site está no ar.

## 4 · Link para o secretário

- **Painel:** `https://dudumimimax-code.github.io/AVISA-AI/painel/` (abre direto, sem chave).
- **App para relatar e confirmar:** `https://dudumimimax-code.github.io/AVISA-AI/?chave=AVISA_CHAVE_LANCAMENTO`. Abrir uma vez com o link inteiro; o aparelho guarda a chave. Sem ela, a IA recusa o relato (protege os créditos do Claude).

Antes de entregar: abra o app pelo link, faça um relato real com 3 fotos e confira se ele aparece no painel, com foto, em até 20 s (filtro **Origem: Reais**).

## O que muda em relação ao piloto no PC

- **Primeiro relato depois de um tempo parado demora cerca de 1 minuto:** o Render grátis dorme após 15 min sem uso. O app já acorda a IA ao abrir, então normalmente ela está pronta quando a pessoa termina as fotos. Para a reunião com o secretário, abra o app uns minutos antes. O plano pago do Render (US$ 7/mês) não dorme.
- **Confirmações dos vizinhos agora vão para a planilha:** com 10, o relato passa a `confirmado` (`validado_por = vizinhos`) e o painel mostra.
- **Fotos:** guardadas no Drive da conta da planilha (pasta privada); a API busca de lá quando o painel ou o app pedem.
- **Explicação por LLM no painel desligada:** sem o servidor do painel, a ficha e o Resumo do dia usam o texto automático.
- **Antifraude de foto repetida reinicia** quando o Render dorme (o registro fica no disco temporário). As outras checagens (EXIF, local, data, limite de Cotia) seguem iguais.
- **Pontos e login por CPF continuam só no aparelho**, como no piloto.
- A `CHAVE_LEITURA` fica dentro do site publicado; por isso a planilha não guarda nome nem CPF.
