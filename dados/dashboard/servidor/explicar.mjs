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

// Resumo executivo da Visão geral: o painel calcula os fatos; o LLM escreve a manchete e 3 pontos com ação.
export const INSTRUCOES_RESUMO = [
  'Você é assessor(a) de gestão da Secretaria de Obras e Meio Ambiente de Cotia/SP.',
  'Você recebe os indicadores JÁ CALCULADOS do painel de zeladoria (relatos de cidadãos validados por IA e por vizinhos):',
  'volume e tendência dos últimos 30 dias, fila em aberto, funil do relato, previsão de agravamento, custo de esperar e',
  'a previsão de onde os problemas vão surgir no próximo mês.',
  'Tarefa: escrever o resumo executivo do dia para o secretário: uma manchete e exatamente 3 pontos.',
  'Priorize: o que piorou, onde agir e o que a previsão do próximo mês pede. O custo de esperar já aparece num cartão',
  'próprio ao lado: pode citá-lo na manchete, mas não faça um ponto só sobre ele.',
  'Regras:',
  '(1) NÚMEROS: use só números que estão no pedido, escritos igual (ex.: "40%", "R$ 113 mil"). Não faça contas novas,',
  'não some nem arredonde por conta própria. Na dúvida, escreva sem número.',
  '(2) FATOS: não cite bairros, categorias ou fatos que não estão no pedido; não cite fontes externas.',
  '(3) TENDÊNCIAS: respeite a direção indicada em cada indicador (subiu, caiu ou estável). Se for "estável", diga que ficou',
  'estável; nunca diga que algo aumentou, caiu, está em alta ou piorou se o pedido não disser isso.',
  '(4) MANCHETE: uma frase com pelo menos um número do pedido, sobre o fato mais importante para a gestão.',
  '(5) Cada ponto: "titulo" com até 6 palavras, "texto" com 1 ou 2 frases e números do pedido, "acao" com 1 frase concreta',
  'para a secretaria. Sem prazos ou urgência inventados (nada de "hoje", "imediatamente" ou "em X dias").',
  '(6) Português do Brasil, tom direto de gestão, sem jargão estatístico. Escreva para pessoas: nunca cite nomes de',
  'campos do pedido nem copie a estrutura; transforme em frase natural',
  '(ex.: "os relatos em aberto passaram de 37 para 40").',
  '(7) Responda SOMENTE um objeto JSON: {"manchete": "...", "pontos": [{"titulo": "...", "texto": "...", "acao": "..."}, ...]}.',
].join(' ');

/** Números de um texto, normalizados: "7.200" e "7200" viram 7200; "1,5" vira 1.5. */
function numeros(texto) {
  return (texto.match(/\d+(?:[.,]\d+)*/g) || []).map((n) => {
    const semMilhar = /^\d{1,3}(\.\d{3})+$/.test(n) ? n.replace(/\./g, '') : n;
    return Number(semMilhar.replace(',', '.'));
  });
}

/** Monta a requisição HTTP para o provedor. Separado para dar para testar sem rede. */
export function montarRequisicao({ provedor, modelo, chave }, pedido, tarefa = 'explicar') {
  const INSTRUCOES_TAREFA = tarefa === 'resumo' ? INSTRUCOES_RESUMO : INSTRUCOES;
  const texto = `${tarefa === 'resumo' ? 'Indicadores do painel' : 'Relato e previsão'} (JSON):\n${JSON.stringify(pedido, null, 1)}`;
  if (provedor === 'gemini') {
    const id = modelo || MODELO_PADRAO.gemini;
    return {
      url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(id)}:generateContent`,
      init: {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': chave },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: INSTRUCOES_TAREFA }] },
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
          messages: [{ role: 'system', content: INSTRUCOES_TAREFA }, { role: 'user', content: texto }],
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

/** O JSON que o provedor devolveu (sem cercas de código). */
function lerJson(provedor, corpo) {
  const texto = provedor === 'gemini'
    ? corpo?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('')
    : corpo?.choices?.[0]?.message?.content;
  if (!texto) throw new Error('resposta vazia do LLM');
  return JSON.parse(texto.replace(/^```(?:json)?\s*|\s*```$/g, ''));
}

const textoObrigatorio = (valor, nome, max = 600) => {
  if (typeof valor !== 'string' || !valor.trim()) throw new Error(`campo ausente: ${nome}`);
  return valor.trim().slice(0, max);
};

/**
 * Guarda-corpo: todo número do texto precisa ter vindo do pedido (chances, faixas, chuva, distâncias, totais...).
 * Assim o LLM não inventa porcentagem, prazo, custo nem quantidade.
 */
function conferirNumeros(textos, pedido) {
  const permitidos = new Set(numeros(JSON.stringify(pedido)));
  const estranho = numeros(textos.join(' ')).find((n) => !permitidos.has(n));
  if (estranho !== undefined) throw new Error(`o LLM citou o número ${String(estranho).replace('.', ',')}, que não veio do pedido`);
}

// Padrão brasileiro: "51%", sem espaço.
const semEspacoNoPorcento = (t) => t.replace(/(\d)\s+%/g, '$1%');

/** Explicação de um relato: os 6 campos, conferidos. */
export function lerResposta(provedor, corpo, pedido) {
  const dados = lerJson(provedor, corpo);
  const saida = {};
  for (const campo of CAMPOS) saida[campo] = textoObrigatorio(dados[campo], campo);
  conferirNumeros(Object.values(saida), pedido);
  for (const campo of CAMPOS) saida[campo] = semEspacoNoPorcento(saida[campo]);
  return saida;
}

/** Resumo do dia: manchete e exatamente 3 pontos, conferidos. */
export function lerResumo(provedor, corpo, pedido) {
  const dados = lerJson(provedor, corpo);
  if (!Array.isArray(dados.pontos) || dados.pontos.length < 3) throw new Error('o resumo precisa de 3 pontos');
  const saida = {
    manchete: textoObrigatorio(dados.manchete, 'manchete', 240),
    pontos: dados.pontos.slice(0, 3).map((p, i) => ({
      titulo: textoObrigatorio(p?.titulo, `pontos[${i}].titulo`, 80),
      texto: textoObrigatorio(p?.texto, `pontos[${i}].texto`, 400),
      acao: textoObrigatorio(p?.acao, `pontos[${i}].acao`, 240),
    })),
  };
  const textos = [saida.manchete, ...saida.pontos.flatMap((p) => [p.titulo, p.texto, p.acao])];
  conferirNumeros(textos, pedido);
  // Urgência inventada ou nome de campo vazando ("leitura indica piorou"): resposta fora das regras.
  const proibida = textos.join(' ').match(/\b(imediatamente|ainda hoje|hoje mesmo|tendencia|leitura indica|variacao)\b/i);
  if (proibida) throw new Error(`o resumo usou "${proibida[0]}", que as regras proíbem`);
  saida.manchete = semEspacoNoPorcento(saida.manchete);
  saida.pontos = saida.pontos.map((p) => ({ titulo: semEspacoNoPorcento(p.titulo), texto: semEspacoNoPorcento(p.texto), acao: semEspacoNoPorcento(p.acao) }));
  return saida;
}

/** Valida o pedido que chega do navegador (só aceita o formato do painel). */
export function pedidoValido(p) {
  return p && typeof p === 'object'
    && ['buraco', 'descarte_irregular', 'esgoto', 'desmatamento'].includes(p.categoria)
    && Array.isArray(p.chances) && p.chances.length === 3
    && JSON.stringify(p).length < 4000;
}

/** Valida o pedido do resumo: os blocos de indicadores que o painel monta (resumo.js). */
export function resumoValido(p) {
  return p && typeof p === 'object' && p.tipo === 'resumo_do_dia'
    && p.indicadores && p.fila && Array.isArray(p.leituras_automaticas)
    && JSON.stringify(p).length < 6000;
}

/** Uma chamada ao LLM. `buscar` é o fetch (trocado nos testes). */
async function chamar(pedido, config, buscar, tempoMs, tarefa) {
  const { url, init, modelo } = montarRequisicao(config, pedido, tarefa);
  const controle = new AbortController();
  const relogio = setTimeout(() => controle.abort(), tempoMs);
  try {
    const resp = await buscar(url, { ...init, signal: controle.signal });
    if (!resp.ok) {
      const erro = new Error(`LLM respondeu ${resp.status}${resp.status === 429 ? ' (limite gratuito)' : ''}`);
      erro.http = true;
      throw erro;
    }
    const ler = tarefa === 'resumo' ? lerResumo : lerResposta;
    return { ...ler(config.provedor, await resp.json(), pedido), origem: 'llm', modelo };
  } finally {
    clearTimeout(relogio);
  }
}

/**
 * Chama o LLM. Se a resposta vier fora das regras (número inventado, campo faltando), tenta mais uma vez;
 * erro de rede, de HTTP ou de tempo não repete, para não gastar a cota nem segurar a tela.
 * `tarefa`: 'explicar' (ficha do relato) ou 'resumo' (Resumo do dia).
 */
export async function pedirExplicacao(pedido, config, buscar = fetch, tempoMs = 9000, tarefa = 'explicar') {
  if (!config.chave) throw new Error('sem chave de LLM no .env do painel');
  try {
    return await chamar(pedido, config, buscar, tempoMs, tarefa);
  } catch (erro) {
    if (erro.http || erro.name === 'AbortError' || erro.name === 'TypeError') throw erro;
    return chamar(pedido, config, buscar, tempoMs, tarefa);
  }
}

/**
 * Fatos da base fictícia, calculados no próprio servidor (mesmo código do painel). Usado quando o app pede o
 * último resumo e ninguém abriu o painel ainda. Quando o painel abre, o resumo dele (com relatos reais) substitui.
 */
async function fatosDaBase() {
  const { readFileSync } = await import('node:fs');
  const ler = (nome) => JSON.parse(readFileSync(new URL(`../../${nome}`, import.meta.url), 'utf8').replace(/^﻿/, ''));
  const [{ fila, insights, prever }, { CUSTOS_REFERENCIA, avaliarAbertos }, { montarFatos }] = await Promise.all([
    import('../src/analise.js'), import('../src/preditivo.js'), import('../src/resumo.js'),
  ]);
  const base = ler('base_simulada.json');
  const modelo = ler('modelo_risco.json');
  const hoje = base.gerado_para;
  const todos = base.relatos;
  const riscos = avaliarAbertos(fila(todos, hoje), todos, modelo, hoje, base.chuva_mensal, base.previsao_chuva.chuva_mm, base.bairros);
  return montarFatos({ todos, base, hoje, riscos, custos: CUSTOS_REFERENCIA, previsao: prever(base), frases: insights(base) });
}

const ROTAS = {
  explicar: { valido: pedidoValido, tempoMs: 9000 },
  resumo: { valido: resumoValido, tempoMs: 15000 },
};

/** Plugin do Vite: POST /api/explicar e /api/resumo (também atrás do proxy /painel/ do app). */
export default function explicarPlugin(env) {
  const config = { provedor: env.LLM_PROVEDOR || 'gemini', chave: env.LLM_CHAVE || '', modelo: env.LLM_MODELO || '' };
  const cache = new Map();
  const andamento = new Map();
  let ultimoResumo = null; // o último Resumo do dia gerado, para o "Relatório de IA" do app (portal)
  let gerandoDaBase = null;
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
      server.middlewares.use(async (req, res, next) => {
        // Leitura do último resumo, para o app do cidadão (Blog → Relatório de IA).
        if (/\/api\/resumo\/ultimo(\?|$)/.test(req.url || '')) {
          if (req.method !== 'GET') return responder(res, 405, { erro: 'use GET' });
          if (ultimoResumo) return responder(res, 200, ultimoResumo);
          try {
            // Ninguém abriu o painel ainda: gera a partir da base, uma vez só (pedidos ao mesmo tempo esperam o mesmo).
            gerandoDaBase ||= fatosDaBase().then((fatos) => pedirExplicacao(fatos, config, fetch, ROTAS.resumo.tempoMs, 'resumo'));
            const resumo = await gerandoDaBase;
            ultimoResumo ||= { ...resumo, gerado_em: new Date().toISOString(), fonte: 'base do painel' };
            return responder(res, 200, ultimoResumo);
          } catch (erro) {
            gerandoDaBase = null;
            server.config.logger.warn(`Resumo do dia indisponível: ${erro.message}`);
            return responder(res, 200, { origem: 'indisponivel', motivo: erro.message });
          }
        }
        const rota = (req.url || '').match(/\/api\/(explicar|resumo)(\?|$)/)?.[1];
        if (!rota) return next();
        if (req.method !== 'POST') return responder(res, 405, { erro: 'use POST' });
        let corpo = '';
        req.on('data', (d) => { corpo += d; if (corpo.length > 8000) req.destroy(); });
        req.on('end', async () => {
          let pedido;
          try { pedido = JSON.parse(corpo); } catch { return responder(res, 400, { erro: 'JSON inválido' }); }
          if (!ROTAS[rota].valido(pedido)) return responder(res, 400, { erro: 'pedido fora do formato do painel' });
          const chaveCache = `${rota}:${JSON.stringify(pedido)}`;
          if (cache.has(chaveCache)) return responder(res, 200, cache.get(chaveCache));
          // Pedido igual já em andamento (ex.: o React em desenvolvimento chama o efeito duas vezes): espera o mesmo.
          if (andamento.has(chaveCache)) {
            try { return responder(res, 200, await andamento.get(chaveCache)); } catch (erro) {
              return responder(res, 200, { origem: 'indisponivel', motivo: erro.message });
            }
          }
          if (Date.now() - janela.inicio > 60000) janela = { inicio: Date.now(), pedidos: 0 };
          if (++janela.pedidos > LIMITE_POR_MINUTO) return responder(res, 200, { origem: 'indisponivel', motivo: 'muitos pedidos neste minuto' });
          try {
            const promessa = pedirExplicacao(pedido, config, fetch, ROTAS[rota].tempoMs, rota);
            andamento.set(chaveCache, promessa);
            const explicacao = await promessa.finally(() => andamento.delete(chaveCache));
            cache.set(chaveCache, explicacao);
            if (rota === 'resumo') ultimoResumo = { ...explicacao, gerado_em: new Date().toISOString(), fonte: 'painel' };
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
