// Explicação do fenômeno por um LLM gratuito (Gemini ou Groq), servida pelo próprio Vite do painel em
// POST /api/explicar. A chave fica no servidor (dados/dashboard/.env, sem prefixo VITE_) e nunca vai
// para o navegador.
//
// Regra de ouro: o modelo estatístico calcula as chances; o LLM só EXPLICA. Se a resposta trouxer
// uma porcentagem que não veio do modelo, ela é descartada e o painel usa o texto automático.

export const CAMPOS = ['fenomeno', 'curto', 'medio', 'longo', 'prioridade', 'acao'];

// Groq: o llama-3.3-70b-versatile saiu do plano gratuito em 16/08/2026; a Groq recomenda o gpt-oss-120b.
const MODELO_PADRAO = { gemini: 'gemini-3.8-flash', groq: 'openai/gpt-oss-120b' };

export const INSTRUCOES = [
  'Você é engenheiro(a) urbano(a) da Secretaria de Obras e Meio Ambiente de Cotia/SP e escreve para gestores públicos.',
  'Você recebe um relato de problema urbano e uma previsão estatística JÁ CALCULADA (modelo de sobrevivência de Cox)',
  'com a chance de o problema agravar em 30 dias, 6 meses e 2 anos, a faixa de incerteza e os fatores que mais pesaram.',
  'Tarefa: explicar o FENÔMENO físico por trás do agravamento e o que tende a acontecer em cada prazo, justificar a prioridade',
  'e recomendar uma ação concreta da prefeitura.',
  'Regras:',
  '(1) NÚMEROS: use só números que estão no pedido, escritos igual (ex.: "51%", sem espaço antes do %).',
  'Não invente prazos, quantidades, custos ou distâncias. Na dúvida, escreva sem número.',
  '(2) FATOS: não descreva o local além do que o pedido diz (não chame a via de corredor importante, não cite trânsito,',
  'escola ou moradores se não estiverem no pedido). Não cite fontes, leis ou dados externos.',
  '(3) PRIORIDADE: comece exatamente com "Risco <classe_risco> em 6 meses" (a classe do pedido) e justifique com os fatores recebidos.',
  '(4) AÇÃO: detalhe a acao_base do pedido, dizendo quem atende (quem_atende). Não troque por obra maior nem acrescente prazo.',
  '(5) Português do Brasil, frases curtas e claras, sem jargão estatístico.',
  '(6) Responda SOMENTE um objeto JSON com as chaves fenomeno, curto, medio, longo, prioridade, acao, cada uma com 1 ou 2 frases.',
].join(' ');

/** Números de um texto, normalizados: "7.200" e "7200" viram 7200; "1,5" vira 1.5. */
function numeros(texto) {
  return (texto.match(/\d+(?:[.,]\d+)*/g) || []).map((n) => {
    const semMilhar = /^\d{1,3}(\.\d{3})+$/.test(n) ? n.replace(/\./g, '') : n;
    return Number(semMilhar.replace(',', '.'));
  });
}

/** Monta a requisição HTTP para o provedor. Separado para dar para testar sem rede. */
export function montarRequisicao({ provedor, modelo, chave }, pedido) {
  const texto = `Relato e previsão (JSON):\n${JSON.stringify(pedido, null, 1)}`;
  if (provedor === 'gemini') {
    const id = modelo || MODELO_PADRAO.gemini;
    return {
      url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(id)}:generateContent`,
      init: {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': chave },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: INSTRUCOES }] },
          contents: [{ parts: [{ text: texto }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.4, maxOutputTokens: 900 },
        }),
      },
      modelo: id,
    };
  }
  if (provedor === 'groq') {
    const id = modelo || MODELO_PADRAO.groq;
    return {
      url: 'https://api.groq.com/openai/v1/chat/completions',
      init: {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${chave}` },
        body: JSON.stringify({
          model: id,
          messages: [{ role: 'system', content: INSTRUCOES }, { role: 'user', content: texto }],
          response_format: { type: 'json_object' },
          temperature: 0.4,
          // gpt-oss raciocina antes de responder e o raciocínio conta no limite: esforço baixo e folga nos tokens.
          ...(id.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {}),
          max_completion_tokens: 2000,
        }),
      },
      modelo: id,
    };
  }
  throw new Error(`Provedor de LLM desconhecido: ${provedor}`);
}

/** Tira o texto da resposta do provedor e valida o JSON. */
export function lerResposta(provedor, corpo, pedido) {
  const texto = provedor === 'gemini'
    ? corpo?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('')
    : corpo?.choices?.[0]?.message?.content;
  if (!texto) throw new Error('resposta vazia do LLM');
  const limpo = texto.replace(/^```(?:json)?\s*|\s*```$/g, '');
  const dados = JSON.parse(limpo);
  const saida = {};
  for (const campo of CAMPOS) {
    if (typeof dados[campo] !== 'string' || !dados[campo].trim()) throw new Error(`campo ausente: ${campo}`);
    saida[campo] = dados[campo].trim().slice(0, 600);
  }
  // Guarda-corpo: todo número do texto precisa ter vindo do pedido (chances, faixas, chuva, distâncias...).
  // Assim o LLM não inventa porcentagem, prazo, custo nem quantidade.
  const permitidos = new Set(numeros(JSON.stringify(pedido)));
  const estranho = numeros(Object.values(saida).join(' ')).find((n) => !permitidos.has(n));
  if (estranho !== undefined) throw new Error(`o LLM citou o número ${String(estranho).replace('.', ',')}, que não veio do pedido`);
  // Padrão brasileiro: "51%", sem espaço.
  for (const campo of CAMPOS) saida[campo] = saida[campo].replace(/(\d)\s+%/g, '$1%');
  return saida;
}

/** Valida o pedido que chega do navegador (só aceita o formato do painel). */
export function pedidoValido(p) {
  return p && typeof p === 'object'
    && ['buraco', 'descarte_irregular', 'esgoto', 'desmatamento'].includes(p.categoria)
    && Array.isArray(p.chances) && p.chances.length === 3
    && JSON.stringify(p).length < 4000;
}

/** Uma chamada ao LLM. `buscar` é o fetch (trocado nos testes). */
async function chamar(pedido, config, buscar, tempoMs) {
  const { url, init, modelo } = montarRequisicao(config, pedido);
  const controle = new AbortController();
  const relogio = setTimeout(() => controle.abort(), tempoMs);
  try {
    const resp = await buscar(url, { ...init, signal: controle.signal });
    if (!resp.ok) {
      const erro = new Error(`LLM respondeu ${resp.status}${resp.status === 429 ? ' (limite gratuito)' : ''}`);
      erro.http = true;
      throw erro;
    }
    return { ...lerResposta(config.provedor, await resp.json(), pedido), origem: 'llm', modelo };
  } finally {
    clearTimeout(relogio);
  }
}

/**
 * Chama o LLM. Se a resposta vier fora das regras (número inventado, campo faltando), tenta mais uma vez;
 * erro de rede, de HTTP ou de tempo não repete, para não gastar a cota nem segurar a tela.
 */
export async function pedirExplicacao(pedido, config, buscar = fetch, tempoMs = 9000) {
  if (!config.chave) throw new Error('sem chave de LLM no .env do painel');
  try {
    return await chamar(pedido, config, buscar, tempoMs);
  } catch (erro) {
    if (erro.http || erro.name === 'AbortError' || erro.name === 'TypeError') throw erro;
    return chamar(pedido, config, buscar, tempoMs);
  }
}

/** Plugin do Vite: POST /api/explicar (também atrás do proxy /painel/ do app). */
export default function explicarPlugin(env) {
  const config = { provedor: env.LLM_PROVEDOR || 'gemini', chave: env.LLM_CHAVE || '', modelo: env.LLM_MODELO || '' };
  const cache = new Map();
  let janela = { inicio: Date.now(), pedidos: 0 };
  const LIMITE_POR_MINUTO = 20; // protege a cota gratuita, já que o túnel deixa o painel público

  const responder = (res, status, corpo) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(corpo));
  };

  return {
    name: 'avisa-explicar',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!/\/api\/explicar(\?|$)/.test(req.url || '')) return next();
        if (req.method !== 'POST') return responder(res, 405, { erro: 'use POST' });
        let corpo = '';
        req.on('data', (d) => { corpo += d; if (corpo.length > 6000) req.destroy(); });
        req.on('end', async () => {
          let pedido;
          try { pedido = JSON.parse(corpo); } catch { return responder(res, 400, { erro: 'JSON inválido' }); }
          if (!pedidoValido(pedido)) return responder(res, 400, { erro: 'pedido fora do formato do painel' });
          const chaveCache = JSON.stringify(pedido);
          if (cache.has(chaveCache)) return responder(res, 200, cache.get(chaveCache));
          if (Date.now() - janela.inicio > 60000) janela = { inicio: Date.now(), pedidos: 0 };
          if (++janela.pedidos > LIMITE_POR_MINUTO) return responder(res, 200, { origem: 'indisponivel', motivo: 'muitos pedidos neste minuto' });
          try {
            const explicacao = await pedirExplicacao(pedido, config);
            cache.set(chaveCache, explicacao);
            responder(res, 200, explicacao);
          } catch (erro) {
            server.config.logger.warn(`Explicação por LLM indisponível: ${erro.message}`);
            responder(res, 200, { origem: 'indisponivel', motivo: erro.name === 'AbortError' ? 'o LLM demorou demais' : erro.message });
          }
        });
        return undefined;
      });
    },
  };
}
