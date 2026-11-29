# Narração do vídeo do app (62 s)

Um trecho por arquivo. Gere cada um no ElevenLabs e salve em `public/narracao/` com o nome indicado (MP3). Cada trecho cabe na janela da cena numa leitura natural (cerca de 2,5 palavras por segundo). Se algum áudio ficar longo, corte palavras em vez de acelerar a voz.

**Modelo:** Eleven v3, que entende as marcas de emoção entre colchetes (`[curious]`, `[warmly]`…). Elas estão em inglês porque o modelo lê assim, e ficam poucas de propósito: emoção leve, sem exagero. No Multilingual v2 as marcas não funcionam: use a coluna "Sem marcas".

**Voz:** pt-BR, tom de conversa, próxima de quem mora na cidade, não de locutor de comercial. *Stability* em "Natural" (meio do controle).

A cena 1 abre com o carro caindo no buraco (só som, sem fala). A narração entra em 2,4 s, e os números aparecem junto com a fala: "300 mil" em 3,0 s e "3 agentes" em 4,2 s; a pergunta, em 5,6 s. Se o áudio sair num ritmo diferente, ajuste a lista `FATOS` em `src/cenas/Rua.jsx`.

| Arquivo | Entra em | Janela | Texto para o Eleven v3 |
| --- | --- | --- | --- |
| `cena-1.mp3` | 2,4 s | 5,4 s | [thoughtful] Cotia tem 300 mil moradores... e só três agentes ambientais. [curious] Quem vê primeiro? Quem mora ali. |
| `cena-2.mp3` | 8,3 s | 11,5 s | [warmly] Com o Avisa Aí, ele escolhe o tipo de problema e tira três fotos, ali mesmo. O GPS do celular marca o lugar. |
| `cena-3.mp3` | 20,3 s | 9,5 s | [confident] Em segundos, a inteligência artificial confere tudo: se as fotos são reais, se mostram o mesmo lugar e se fica em Cotia. |
| `cena-4.mp3` | 30,3 s | 11,5 s | Ficou em dúvida? Os vizinhos que estão perto recebem um aviso. [warmly] Eles vão até lá e confirmam com uma foto, como quem confirma um radar no Waze. |
| `cena-5.mp3` | 42,3 s | 9,5 s | [confident] A secretaria ganha um painel: cada relato confirmado aparece no mapa, com foto e protocolo. O fiscal vai direto ao ponto. |
| `cena-6.mp3` | 52,3 s | 6,3 s | [warmly] E quem mora ganha um blog com as notícias do bairro... [happy] e pontos que viram brindes do comércio local. |
| `cena-7.mp3` | 58,8 s | 3,1 s | [warmly] Cotia já tem trezentos mil fiscais. ... Falta o app. |

As reticências (`...`) pedem uma pausa curta. "Avisa Aí" está escrito assim para o ElevenLabs pronunciar certo.

## Sem marcas (Multilingual v2 ou outra voz)

1. Cotia tem 300 mil moradores e só três agentes ambientais. Quem vê primeiro? Quem mora ali.
2. Com o Avisa Aí, ele escolhe o tipo de problema e tira três fotos, ali mesmo. O GPS do celular marca o lugar.
3. Em segundos, a inteligência artificial confere tudo: se as fotos são reais, se mostram o mesmo lugar e se fica em Cotia.
4. Ficou em dúvida? Os vizinhos que estão perto recebem um aviso. Eles vão até lá e confirmam com uma foto, como quem confirma um radar no Waze.
5. A secretaria ganha um painel: cada relato confirmado aparece no mapa, com foto e protocolo. O fiscal vai direto ao ponto.
6. E quem mora ganha um blog com as notícias do bairro e pontos que viram brindes do comércio local.
7. Cotia já tem trezentos mil fiscais. Falta o app.

## Áudio usado no vídeo

O ElevenLabs gerou a narração inteira num arquivo só: `public/narracao/narracao-completa.mp3` (voz "Lala B. - Upbeat", 49,5 s). O vídeo toca esse arquivo em 7 trechos, cortados nas pausas entre as frases, cada um no começo da sua cena. Os tempos estão na lista `NARRACAO` em `src/Video.jsx`.

Se gerar a narração de novo, salve com o mesmo nome e confira os cortes (o fim de cada frase no arquivo novo).

```powershell
npm.cmd run render
```

Sai `out/avisa-ai.mp4` com voz e efeitos. `npm.cmd run render:sem-voz` gera a versão só com efeitos.
