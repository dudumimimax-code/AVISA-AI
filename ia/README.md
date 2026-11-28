# IA do AVISA.AÍ · visão computacional

Recebe a foto de um relato e devolve se ela vira relato confirmado, task para os vizinhos ou se é rejeitada. Junta duas camadas:

1. **Antifraude local, sem IA e sem custo:** foto repetida (hash perceptual, pega a mesma foto mesmo redimensionada), GPS da foto longe do local informado (mais de 500 m), foto com mais de 7 dias, foto sem metadados (sinal de print ou imagem da internet).
2. **Visão computacional com o Claude** (`claude-opus-5-5`): categoria, se bate com a escolhida pelo morador, veracidade (real / suspeita / falsa), nível de gravidade I/II/III, confiança e justificativa curta.

## Como rodar

No PowerShell, dentro de `ia/`:

```powershell
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt
.venv\Scripts\python -m uvicorn avisa_ia.api:app --reload --port 8000
```

Credencial do Claude: o jeito recomendado é o login pela CLI `ant` (no console, "Conectar-se à Claude API" → "Seu próprio computador"), sem chave em arquivo. A alternativa é uma chave de API na variável `ANTHROPIC_API_KEY`. Passo a passo para um PC novo em [docs/proximos-passos.md](../docs/proximos-passos.md).

Documentação interativa, para testar mandando uma foto pelo navegador: <http://localhost:8000/docs>

Sem a chave, a API funciona do mesmo jeito: o antifraude roda e todo relato vai para os vizinhos com `erro_ia` explicando o motivo. Assim a demo não trava se a internet cair.

## Contrato para o app

`POST /analisar` em `multipart/form-data`:

| Campo | Obrigatório | Exemplo |
| --- | --- | --- |
| `foto` | sim | arquivo JPEG/PNG, até 15 MB |
| `categoria` | sim | `buraco`, `descarte_irregular`, `esgoto` ou `desmatamento` |
| `lat`, `lon` | não | `-23.6038`, `-46.9190` (localização do celular) |
| `id_relato` | não | id do relato no app; sem ele, um id é gerado |

Resposta:

```json
{
  "decisao": "confirmado_ia",
  "motivo": "Relato confirmado pela IA: buraco, nível II.",
  "ia": {
    "categoria": "buraco",
    "categoria_confere": true,
    "veracidade": "real",
    "confianca": 0.92,
    "nivel": "II",
    "justificativa": "Buraco largo no meio da faixa, obriga os carros a desviar.",
    "sinais_de_fraude": []
  },
  "antifraude": { "hash_imagem": "2cedc4e76f6eead5", "duplicada_de": null, "tem_exif": true,
                  "data_foto": "2026-11-28T14:02:11", "distancia_m": 12, "alertas": [] },
  "erro_ia": null
}
```

`decisao` é o que o app usa:

| Valor | Quando | O que o app faz |
| --- | --- | --- |
| `confirmado_ia` | foto real, categoria confere, confiança de 80% ou mais, nenhum alerta | gera protocolo e ponto no mapa de calor |
| `precisa_vizinhos` | confiança baixa, foto suspeita, categoria diferente, alerta de antifraude ou IA fora do ar | cria task para vizinhos confirmarem com nova foto |
| `rejeitado` | foto repetida, falsa ou fora do tema (com 70% ou mais de confiança) | avisa o morador e não dá pontos |

Os limiares mudam por variável de ambiente: `AVISA_IA_LIMIAR_CONFIRMAR` (padrão 0.8) e `AVISA_IA_LIMIAR_REJEITAR` (padrão 0.7).

## Medir acertos com fotos reais

Passo a passo para quem tira e organiza as fotos: [docs/tutorial-fotos-teste.md](../docs/tutorial-fotos-teste.md).

Coloque as fotos em `fotos_teste/<categoria>/nivel_1|nivel_2|nivel_3/` (veja as pastas aceitas no topo de [avaliar.py](avaliar.py)). O nome da pasta é o gabarito e também a categoria que o "morador" escolheu, então não misture fotos de outra categoria nessas pastas. A pasta de nível é opcional; com ela, o script também mede o acerto do nível de gravidade.

Para testar se a IA percebe quando o morador escolhe a categoria errada, use `fotos_teste/morador_errou/<o que a foto mostra>__disse_<o que o morador escolheu>/`, por exemplo `esgoto__disse_buraco/`. A IA recebe a categoria errada e acerta se disser o que a foto mostra e avisar que a categoria não confere. O resultado sai num placar separado.

Depois rode:

```powershell
.venv\Scripts\python avaliar.py fotos_teste
```

Cada foto é uma chamada paga: cerca de US$ 0,01 a 0,02 por foto no Opus 5.5. A base `fotos_teste/` está no repositório para rodar em qualquer PC; `dados_locais/` e `fotos_internet/` não vão para o Git. O repositório é público: não coloque fotos com rosto, placa ou endereço sem autorização.

## Testes

```powershell
.venv\Scripts\python -m pytest
```

Os testes usam uma IA simulada e não gastam créditos.

## Arquivos

| Arquivo | O que faz |
| --- | --- |
| [avisa_ia/api.py](avisa_ia/api.py) | servidor HTTP (FastAPI) |
| [avisa_ia/pipeline.py](avisa_ia/pipeline.py) | junta antifraude + IA e decide |
| [avisa_ia/classificador.py](avisa_ia/classificador.py) | chamada ao Claude e o prompt de classificação |
| [avisa_ia/antifraude.py](avisa_ia/antifraude.py) | hash de imagem, GPS, data, EXIF |
| [avisa_ia/imagem.py](avisa_ia/imagem.py) | abre a foto, corrige orientação, reduz tamanho |
| [avisa_ia/schema.py](avisa_ia/schema.py) | tipos da resposta |
