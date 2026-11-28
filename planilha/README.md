# Planilha de relatos · AVISA.AÍ

Cada relato analisado pela IA vira uma linha numa planilha Google. O painel da secretaria lê essa planilha e mostra os relatos reais junto com a base fictícia.

```
Celular ─► App (GitHub Pages) ─► API da IA (Docker no Render) ─► Apps Script ─► Google Sheets
                                                                                    │
                          Painel da secretaria (GitHub Pages /painel/) ◄── lê ──────┘
```

- **Quem grava é a API**, com a `CHAVE_GRAVACAO`, que fica só no Render. O celular nunca fala com a planilha, então ninguém consegue inventar linhas pelo navegador.
- **Quem lê é o painel**, com a `CHAVE_LEITURA`. Essa chave vai dentro do site e é visível para quem souber procurar. Por isso a planilha não guarda nome nem CPF. Ela guarda o problema, o local, a decisão da IA e o link da foto.
- **Fotos:** a foto principal de cada relato (a que a IA apontou como a melhor) vai para a pasta **AVISA.AÍ - Fotos dos relatos**, no Drive da conta dona da planilha. A pasta é **privada**: o link na coluna `foto` e o botão "Foto" do painel só abrem para quem tem acesso à pasta. Não compartilhe a pasta como "qualquer pessoa com o link", porque foto pode mostrar rosto, placa ou casa.
- Entram todos os relatos, inclusive os rejeitados. O painel conta os validados no filtro "Situação".

## Passo 1 · Planilha e Apps Script

1. Entre no Google com a conta do projeto (de preferência uma conta da equipe, não a pessoal).
2. Crie uma planilha em <https://sheets.new>, por exemplo **AVISA.AÍ · Relatos**.
3. **Extensões > Apps Script**. Apague o código que aparece, cole o conteúdo de [Code.gs](Code.gs) e salve.
4. Em **Configurações do projeto** (engrenagem), ajuste o fuso para `(GMT-03:00) São Paulo`.
5. Escolha a função **`setup`** e clique em **Executar**. Autorize; se aparecer "O Google não verificou este app", clique em **Avançado > Acessar**.
6. No **Registro de execução** aparecem as duas chaves. Guarde as duas; para ver de novo, rode `mostrarChaves`.

## Passo 2 · Publicar como App da Web

1. **Implantar > Nova implantação > App da Web**.
2. **Executar como: Eu** e **Quem pode acessar: Qualquer pessoa**.
3. Copie a URL que termina em `/exec`.

> **Atualizou o `Code.gs`?** Rode `setup` de novo (na versão com fotos, ele pede permissão para o Google Drive) e depois publique uma nova versão.
>
> Ao mudar o `Code.gs` depois, use **Implantar > Gerenciar implantações > editar > Nova versão**, para a URL continuar a mesma.

## Passo 3 · Ligar a API (Render)

Nas variáveis de ambiente do serviço da IA:

| Variável | Valor |
| --- | --- |
| `AVISA_PLANILHA_URL` | URL `/exec` do passo 2 |
| `AVISA_PLANILHA_CHAVE` | `CHAVE_GRAVACAO` |

A API grava depois de responder ao celular, então o morador não espera o Google. Se a planilha falhar, o relato é analisado do mesmo jeito e o erro fica só no log do Render.

## Passo 4 · Ligar o painel (GitHub)

Em **Settings > Secrets and variables > Actions > Variables**:

| Variável | Valor |
| --- | --- |
| `AVISA_PLANILHA_URL` | URL `/exec` do passo 2 |
| `AVISA_PLANILHA_LEITURA` | `CHAVE_LEITURA` |

No próximo deploy, o painel em `https://SEU-USUARIO.github.io/AVISA-AI/painel/` mostra os relatos reais, que se atualizam a cada minuto. Use o filtro **Origem dos dados** para ver só os reais.

Para testar no PC, crie `dados/dashboard/.env.local` com as mesmas duas informações (`VITE_PLANILHA_URL` e `VITE_PLANILHA_CHAVE`) e rode `npm run dev`.

## Colunas

`id`, `protocolo`, `criado_em`, `data`, `categoria`, `categoria_escolhida`, `nivel` (1 a 3), `lat`, `lon`, `cep`, `status` (`confirmado`, `aguardando`, `rejeitado`; a secretaria pode mudar para `em_atendimento` ou `resolvido` direto na planilha), `validado_por`, `decisao`, `confianca`, `veracidade`, `justificativa`, `alertas`, `num_fotos`, `erro_ia`, `confirmacoes`, `resolvido_em`, `foto` (link da foto no Drive).

Para marcar um relato como resolvido, mude `status` para `resolvido` e preencha `resolvido_em` com a data. O painel mostra a mudança no minuto seguinte.
