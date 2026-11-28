# Tutorial · Fotos de teste da IA

Este passo a passo serve para medir se a IA do AVISA.AÍ acerta a **categoria** e o **nível de gravidade** das fotos. Quem tira e organiza as fotos não precisa programar nada: basta colocar cada foto na pasta certa.

## 1. Como as pastas funcionam

O nome da pasta é a resposta certa. A IA não vê o nome da pasta. Ela só recebe a foto e a categoria que o "morador" escolheu, e depois o script compara a resposta dela com a pasta.

```
fotos_teste/
  buraco/
    nivel_1/        3 fotos de buraco leve
    nivel_2/        3 fotos de buraco médio
    nivel_3/        3 fotos de buraco urgente
  descarte_irregular/
    nivel_1/  nivel_2/  nivel_3/
  esgoto/
    nivel_1/  nivel_2/  nivel_3/
  desmatamento/
    nivel_1/  nivel_2/  nivel_3/
  outro/            3 fotos que não têm nada a ver (um gato, uma sala, uma praça limpa)
  falsa/            3 prints ou imagens da internet
  morador_errou/
    buraco__disse_esgoto/     1 ou 2 fotos
    esgoto__disse_buraco/     1 ou 2 fotos
```

Meta: **3 fotos por nível em cada categoria**, ou seja, 9 fotos por categoria e 36 no total, mais as pastas `outro`, `falsa` e `morador_errou`.

Regras rápidas:

- Não misture: uma foto de esgoto nunca vai dentro de `buraco/`. Para testar categoria errada, use `morador_errou/`.
- `outro` e `falsa` não têm pastas de nível.
- O nome do arquivo tanto faz (`foto1.jpg`, `IMG_2034.jpg`).
- Formatos aceitos: JPG, PNG ou WEBP. No iPhone, ajuste a câmera para "Mais compatível" ou exporte em JPG, porque HEIC não funciona.
- Nas pastas de categoria, use fotos reais tiradas por vocês. Foto da internet vai em `falsa/`.

## 2. Como escolher o nível

É a mesma régua que a IA usa (está no prompt em [classificador.py](../ia/avisa_ia/classificador.py)):

| Nível | Quer dizer | Buraco | Descarte irregular | Esgoto | Desmatamento |
| --- | --- | --- | --- | --- | --- |
| **nivel_1** (leve) | pequeno, sem risco imediato | buraco raso, rachadura | pouco lixo, um saco | poça pequena, cheiro | poucos galhos cortados |
| **nivel_2** (médio) | atrapalha ou pode piorar logo | obriga o carro a desviar | monte de entulho | esgoto escorrendo na calçada | algumas árvores derrubadas |
| **nivel_3** (urgente) | risco à segurança ou à saúde agora | cratera que pode causar acidente | lixo bloqueando rua ou córrego | esgoto em área com crianças | queimada ativa, área grande derrubada |

Na dúvida entre dois níveis, escolha o que a equipe da prefeitura escolheria ao ver a foto. Se nem vocês concordam, a foto é ambígua: melhor trocar por outra.

## 3. Morador errou

Aqui a foto mostra uma coisa, mas o morador marcou outra no app. O nome da pasta diz as duas:

```
<o que a foto mostra>__disse_<o que o morador marcou>
```

Exemplo: `buraco__disse_esgoto/` é a **foto de um buraco** que o morador **marcou como esgoto** no aplicativo. A IA acerta se disser "isso é buraco" e avisar que a categoria não confere.

- São dois sublinhados antes de `disse`.
- Os nomes das categorias são sempre `buraco`, `descarte_irregular`, `esgoto` ou `desmatamento` (a foto também pode ser `outro`).
- Se quiser medir o nível aqui também, dá para criar `nivel_1`, `nivel_2` e `nivel_3` dentro da pasta. É opcional.

## 4. Como mandar as fotos

A base `fotos_teste/` fica no GitHub, para rodar a avaliação em qualquer PC (como o da FATEC). O repositório é público, então evite fotos com rosto, placa de carro ou endereço de alguém sem autorização, e apague o GPS antes de subir.

1. Crie no Google Drive uma pasta `fotos_teste` com a mesma estrutura do passo 1.
2. Compartilhe com o Carlos.
3. Se mandar pelo WhatsApp, envie como **documento**, não como foto: o WhatsApp comprime a imagem e apaga o GPS e a data.

## 5. Como rodar a avaliação (Carlos)

1. Baixe a pasta do Drive e coloque em `AVISA-AI\ia\fotos_teste\`.
2. No PowerShell, dentro de `AVISA-AI\ia`:

```powershell
.venv\Scripts\python avaliar.py fotos_teste
```

Cada foto é uma chamada paga: umas 50 fotos custam cerca de US$ 0,50 a 1,00 no Opus 5.5. Para comparar com o Sonnet 5.5, rode de novo assim:

```powershell
$env:AVISA_IA_MODELO = "claude-sonnet-5-5"; .venv\Scripts\python avaliar.py fotos_teste
```

## 6. Como ler o resultado

Primeiro aparece uma linha por foto, com `ok` ou `ERRO`. No fim vêm até três placares:

```
Acerto por categoria:
  buraco               9/9
  esgoto               8/9
  TOTAL               33/36

Acerto do nível de gravidade (só fotos em pastas nivel_1, nivel_2, nivel_3):
                         exato     errou por 1 no máx.
  buraco                   6/9                     9/9
  TOTAL                   24/36                   34/36

Morador escolheu a categoria errada:
  IA percebeu          3/4   (avisou que a categoria não confere)
  IA acertou tudo      2/4   (percebeu e disse o que a foto mostra)
```

- **exato**: a IA deu o mesmo nível da pasta.
- **errou por 1 no máx.**: confundiu vizinhos (I com II, II com III), o que é aceitável. Errar por 2 (I com III) é grave.
- Se aparecer **Pastas ignoradas**, alguma pasta está com nome errado; o motivo vem escrito do lado.

Com os erros em mãos, Carlos e Maria ajustam o prompt em [classificador.py](../ia/avisa_ia/classificador.py) e rodam de novo.
