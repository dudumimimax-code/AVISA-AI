import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerResposta, montarRequisicao, pedidoValido, pedirExplicacao } from '../servidor/explicar.mjs';

const pedido = {
  categoria: 'buraco',
  nivel: 2,
  chances: [
    { horizonte: '30 dias', chance: '12%', faixa: '9%–15%' },
    { horizonte: '6 meses', chance: '48%', faixa: '42%–54%' },
    { horizonte: '2 anos', chance: '81%', faixa: '76%–86%' },
  ],
};
const resposta = {
  fenomeno: 'A água entra pela falha do asfalto.',
  curto: 'Em 30 dias, 12% de chance.',
  medio: 'Em 6 meses, 48%.',
  longo: 'Em 2 anos, 81%.',
  prioridade: 'Risco médio.',
  acao: 'Incluir na próxima rota de tapa-buraco.',
};
const respostaHttp = (corpo, status = 200) => async () => ({ ok: status < 400, status, json: async () => corpo });

test('monta a requisição do Gemini e do Groq sem expor a chave no corpo', () => {
  const g = montarRequisicao({ provedor: 'gemini', chave: 'k1' }, pedido);
  assert.match(g.url, /generativelanguage\.googleapis\.com\/v1beta\/models\/.+:generateContent$/);
  assert.equal(g.init.headers['x-goog-api-key'], 'k1');
  assert.equal(JSON.parse(g.init.body).generationConfig.responseMimeType, 'application/json');
  assert.ok(!g.init.body.includes('k1'));

  const q = montarRequisicao({ provedor: 'groq', chave: 'k2', modelo: 'meu-modelo' }, pedido);
  assert.equal(q.url, 'https://api.groq.com/openai/v1/chat/completions');
  assert.equal(q.init.headers.Authorization, 'Bearer k2');
  assert.equal(JSON.parse(q.init.body).model, 'meu-modelo');
});

test('lê a resposta dos dois provedores', () => {
  const texto = JSON.stringify(resposta);
  assert.equal(lerResposta('gemini', { candidates: [{ content: { parts: [{ text: texto }] } }] }, pedido).medio, resposta.medio);
  assert.equal(lerResposta('groq', { choices: [{ message: { content: `\`\`\`json\n${texto}\n\`\`\`` } }] }, pedido).acao, resposta.acao);
});

test('descarta resposta com porcentagem inventada ou campo faltando', () => {
  const inventada = JSON.stringify({ ...resposta, longo: 'Em 2 anos, 95% de chance.' });
  assert.throws(() => lerResposta('groq', { choices: [{ message: { content: inventada } }] }, pedido), /95/);
  const prazo = JSON.stringify({ ...resposta, acao: 'Concluir o reparo em 17 dias.' });
  assert.throws(() => lerResposta('groq', { choices: [{ message: { content: prazo } }] }, pedido), /17/, 'prazo inventado');
  const faltando = JSON.stringify({ ...resposta, acao: '' });
  assert.throws(() => lerResposta('groq', { choices: [{ message: { content: faltando } }] }, pedido), /acao/);
});

test('sem chave ou com erro do provedor, não chama ou avisa o motivo', async () => {
  await assert.rejects(pedirExplicacao(pedido, { provedor: 'gemini', chave: '' }), /sem chave/);
  await assert.rejects(pedirExplicacao(pedido, { provedor: 'groq', chave: 'x' }, respostaHttp({}, 429)), /limite gratuito/);
  const ok = await pedirExplicacao(pedido, { provedor: 'groq', chave: 'x' }, respostaHttp({ choices: [{ message: { content: JSON.stringify(resposta) } }] }));
  assert.equal(ok.origem, 'llm');
});

test('só aceita pedidos no formato do painel', () => {
  assert.ok(pedidoValido(pedido));
  assert.ok(!pedidoValido({ categoria: 'outra', chances: [] }));
  assert.ok(!pedidoValido({ ...pedido, lixo: 'x'.repeat(5000) }));
});

test('aceita números do pedido em outro formato e tira o espaço antes do %', () => {
  const comEspaco = JSON.stringify({ ...resposta, medio: 'Em 6 meses, 48 % (42 %–54 %).' });
  const lido = lerResposta('groq', { choices: [{ message: { content: comEspaco } }] }, { ...pedido, densidade: 7200 });
  assert.equal(lido.medio, 'Em 6 meses, 48% (42%–54%).');
  const milhar = JSON.stringify({ ...resposta, fenomeno: 'Bairro com 7.200 hab/km².' });
  assert.ok(lerResposta('groq', { choices: [{ message: { content: milhar } }] }, { ...pedido, densidade: 7200 }));
});

test('resposta fora das regras: tenta de novo uma vez; erro HTTP não repete', async () => {
  let chamadas = 0;
  const ruimDepoisBoa = async () => {
    chamadas += 1;
    const conteudo = chamadas === 1 ? JSON.stringify({ ...resposta, acao: 'Em 17 dias.' }) : JSON.stringify(resposta);
    return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: conteudo } }] }) };
  };
  const ok = await pedirExplicacao(pedido, { provedor: 'groq', chave: 'x' }, ruimDepoisBoa);
  assert.equal(ok.origem, 'llm');
  assert.equal(chamadas, 2);

  let http = 0;
  await assert.rejects(pedirExplicacao(pedido, { provedor: 'groq', chave: 'x' }, async () => { http += 1; return { ok: false, status: 429, json: async () => ({}) }; }));
  assert.equal(http, 1, 'limite gratuito não gasta outra chamada');
});