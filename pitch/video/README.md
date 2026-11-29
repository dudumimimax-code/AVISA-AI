# Vídeo do app (pitch, 60 s)

Feito com [Remotion](https://www.remotion.dev/) e `@remotion/three` (React + three.js). Segue o roteiro "Vídeo do app" do doc do pitch: rua em 3D, relato no celular, resposta da IA, vizinha confirma, ponto no painel, pontos e logo.

As telas do celular e do painel são capturas reais do app (`public/telas/`), com o app no **modo mock**: nenhuma chamada paga à IA.

## Comandos (Git Bash ou `npm.cmd` no PowerShell)

```powershell
npm.cmd install
npm.cmd run studio      # abre o editor no navegador para ver e ajustar as cenas
npm.cmd run render      # gera out/avisa-ai.mp4 (60 s, 1920x1080, 30 fps, com narração e efeitos)
```

O render usa o Edge do Windows (`remotion.config.js`). Em outro sistema, apague a linha `setBrowserExecutable` e o Remotion baixa o navegador dele.

Para revisar alguns quadros sem renderizar tudo: `node quadros.mjs 100 900 1500` (saem em `out/`).

## Gravar as telas de novo (quando o app mudar)

1. App no modo mock, na porta 5190 (usa o `.env.video` do app, fora do Git: `VITE_API_MODE=mock`):
   `npm.cmd --prefix ../../app/avisa-app run dev -- --mode video --port 5190`
2. Painel: `npm.cmd --prefix ../../dados/dashboard run dev` (porta 5180)
3. `node capturar-telas.mjs`

O script abre um Edge invisível, entra com a conta de exemplo do mock, faz um relato de buraco com 3 fotos de `ia/fotos_teste/buraco` e salva as telas.

## Modelos 3D (opcional, CC0)

Sem eles o vídeo usa versões simples feitas no código.

| Pacote | Onde salvar |
| --- | --- |
| Quaternius · Universal Animation Library (versão grátis) | `public/modelos/personagem.glb` |
| Quaternius · Cars Pack (FBX) | `public/modelos/carros/carro-1.fbx` (NormalCar1), `carro-2.fbx` (Taxi), `carro-3.fbx` (NormalCar2) |

Se um carro aparecer de ré ou de lado, ajuste `GIRO_CARRO` em `src/comum.jsx`.

## Efeitos sonoros

Gerados em código por `gerar-sons.mjs` (síntese, sem arquivos de terceiros) em `public/sons/`: carro passando, "tu-tum" do buraco, flash, plim, sonar, vibração, progresso 1→10, zoom, swoosh, logo. Para refazer: `node gerar-sons.mjs`. Cada som é posicionado na cena com `<Som de={quadro} arquivo="..." volume={...} />`.

## Narração

Texto e tempos em [narracao.md](narracao.md).

## Cenas

| Tempo | Arquivo | O que mostra |
| --- | --- | --- |
| 0–9 s | `src/cenas/Rua.jsx` + `src/cenario.jsx` | Gancho: carro cai no buraco; bairro com mata, casas, postes e pássaros; números de Cotia; morador aponta |
| 9–27 s | `src/cenas/Relato.jsx` | Celular 3D com as telas do relato e a análise da IA |
| 27–39 s | `src/cenas/Vizinhos.jsx` | Aviso para a vizinha a 200 m, confirmação com foto, 10/10 |
| 39–48 s | `src/cenas/Painel.jsx` | Painel da secretaria, ponto no mapa com foto e protocolo |
| 48–60 s | `src/cenas/Final.jsx` | O que a população ganha: blog do bairro, pontos e cupom do parceiro (nome genérico), logo |

Licença do Remotion: grátis para pessoas físicas e empresas de até 3 pessoas. Se o AVISA.AÍ virar empresa maior, precisa da licença paga.
