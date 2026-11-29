import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CATEGORIAS, FILTROS_INICIAIS, STATUS,
  diasEntre, fila, filtrar, fluxoMensal, funil, filtrarRecorte, indicadores, insights, porBairro, porCategoriaNivel, porMes, prever, regressao, resolvidos, tendencia,
} from '../src/analise.js';
import { anelDoLimite, dentro, maisProximo } from '../../limite/geometria.mjs';
import { FLORESTAS } from '../../limite/florestas.mjs';

const base = JSON.parse(readFileSync(new URL('../../base_simulada.json', import.meta.url), 'utf8'));
const hoje = base.gerado_para;

test('a base é coerente', () => {
  assert.ok(base.relatos.length >= 120 && base.relatos.length <= 220, 'base enxuta: cerca de 150 relatos, com focos por categoria');
  const bairros = new Set(base.bairros.map((b) => b.nome));
  for (const r of base.relatos) {
    assert.ok(CATEGORIAS.some((c) => c.id === r.categoria), r.id);
    assert.ok([1, 2, 3].includes(r.nivel), r.id);
    assert.ok(r.status in STATUS, r.id);
    assert.ok(bairros.has(r.bairro), r.id);
    assert.ok(r.data <= hoje, r.id);
    assert.equal(Boolean(r.protocolo), Boolean(r.validado_por), r.id);
    assert.equal(Boolean(r.resolvido_em), r.status === 'resolvido', r.id);
    if (r.resolvido_em) assert.ok(r.resolvido_em > r.data && r.resolvido_em <= hoje, r.id);
  }
});

test('filtros respeitam período, categoria e situação', () => {
  const f = { ...FILTROS_INICIAIS, periodo: '30', categorias: ['esgoto'] };
  const lista = filtrar(base.relatos, f, hoje);
  assert.ok(lista.length > 0);
  assert.ok(lista.every((r) => r.categoria === 'esgoto' && r.data > '2026-10-29'));
  assert.ok(lista.every((r) => !['rejeitado', 'aguardando'].includes(r.status)));
});

test('categorias e gravidades aceitam várias escolhas', () => {
  const f = { ...FILTROS_INICIAIS, categorias: ['esgoto', 'buraco'], niveis: [2, 3] };
  const lista = filtrar(base.relatos, f, hoje);
  assert.deepEqual([...new Set(lista.map((r) => r.categoria))].sort(), ['buraco', 'esgoto']);
  assert.deepEqual([...new Set(lista.map((r) => r.nivel))].sort(), [2, 3]);
  const soma = (categorias) => filtrar(base.relatos, { ...f, categorias }, hoje).length;
  assert.equal(lista.length, soma(['esgoto']) + soma(['buraco']));
});

test('indicadores e somas fecham', () => {
  const recorte = filtrarRecorte(base.relatos, FILTROS_INICIAIS, hoje);
  const k = indicadores(recorte);
  assert.equal(k.recebidos, base.relatos.length);
  assert.equal(k.validados, k.abertos + k.resolvidos);
  const validos = filtrar(base.relatos, FILTROS_INICIAIS, hoje);
  assert.equal(porBairro(validos, base.bairros).reduce((s, b) => s + b.total, 0), validos.length);
});

test('indicadores de uma lista vazia não quebram', () => {
  assert.equal(indicadores([]).medianaDias, null);
  assert.deepEqual(fila([], hoje), []);
});

test('a fila vem por gravidade e depois por idade', () => {
  const lista = fila(base.relatos, hoje);
  for (let i = 1; i < lista.length; i++) {
    const [a, b] = [lista[i - 1], lista[i]];
    assert.ok(a.nivel > b.nivel || (a.nivel === b.nivel && a.dias >= b.dias));
  }
});

test('regressão recupera uma reta conhecida', () => {
  const r = regressao([1, 2, 3, 4].map((x) => ({ x, y: 2 + 3 * x })));
  assert.ok(Math.abs(r.a - 2) < 1e-9 && Math.abs(r.b - 3) < 1e-9 && Math.abs(r.r2 - 1) < 1e-9);
});

test('previsão: bairros somam o total da cidade, nas 4 categorias', () => {
  const p = prever(base);
  assert.equal(p.categorias.length, CATEGORIAS.length);
  assert.ok(Math.abs(p.bairros.reduce((s, b) => s + b.esperado, 0) - p.total) < 1e-6);
  for (const c of p.categorias) {
    const nosBairros = p.bairros.reduce((s, b) => s + b.porCategoria.find((x) => x.id === c.id).esperado, 0);
    assert.ok(Math.abs(nosBairros - c.total) < 1e-6, c.id);
    assert.ok(c.total >= 0, c.id);
  }
  // Ordenada do maior risco para o menor, e o primeiro é sempre "alto".
  for (let i = 1; i < p.bairros.length; i++) assert.ok(p.bairros[i - 1].esperado >= p.bairros[i].esperado);
  assert.equal(p.bairros[0].risco, 'alto');
});

test('previsão: mais chuva, mais buraco; seca, mais queimada', () => {
  const comChuva = (mes, chuva_mm) => prever({ ...base, previsao_chuva: { mes, chuva_mm } });
  const total = (p, id) => p.categorias.find((c) => c.id === id).total;
  assert.ok(total(comChuva('2026-12', 260), 'buraco') > total(comChuva('2026-12', 40), 'buraco'));
  assert.ok(total(comChuva('2027-08', 40), 'desmatamento') > total(comChuva('2026-12', 40), 'desmatamento'));
});

test('os três insights batem com o texto', () => {
  const [chuva, seca, onde] = insights(base);
  // As frases afirmam "maior" e "acima": os percentuais precisam ser positivos.
  assert.match(chuva.texto, /foi [1-9]\d*% maior/);
  assert.match(seca.texto, /ficaram [1-9]\d*% acima/);
  assert.match(onde.texto, /lideram os \d+ relatos urgentes/);
});

test('painel de resolvidos fecha com os indicadores', () => {
  const recorte = filtrarRecorte(base.relatos, FILTROS_INICIAIS, hoje);
  const r = resolvidos(recorte, hoje);
  const k = indicadores(recorte);
  assert.equal(r.total, k.resolvidos);
  assert.equal(r.medianaDias, k.medianaDias);
  for (const grupo of [r.porCategoria, r.porNivel]) {
    assert.equal(grupo.reduce((s, g) => s + g.resolvidos, 0), r.total);
    assert.equal(grupo.reduce((s, g) => s + g.validados, 0), r.validados);
  }
  assert.equal(resolvidos([], hoje).medianaDias, null);
});

test('bairros e relatos ficam dentro do limite de Cotia', () => {
  const anel = anelDoLimite(JSON.parse(readFileSync(new URL('../../limite/cotia_limite.geojson', import.meta.url), 'utf8')));
  assert.ok(!dentro(-23.5505, -46.6333, anel), 'o centro de São Paulo não é Cotia');
  for (const p of [...base.bairros, ...base.relatos]) assert.ok(dentro(p.lat, p.lon, anel), p.id ?? p.nome);
});

test('relatos se espalham pelo bairro sem trocar de bairro', () => {
  for (const r of base.relatos) assert.equal(maisProximo(r.lat, r.lon, base.bairros), r.bairro, r.id);
  for (const categoria of CATEGORIAS) {
    // Ainda aparecem pontos em vários lugares (grade de ~1 km), não um ponto só.
    const celulas = new Set(base.relatos.filter((r) => r.categoria === categoria.id)
      .map((r) => `${r.lat.toFixed(2)},${r.lon.toFixed(2)}`));
    assert.ok(celulas.size >= 12, `${categoria.id}: ${celulas.size} células`);
  }
});

test('cada categoria tem um foco claro, em lugares diferentes', () => {
  const focos = { buraco: 'Caucaia do Alto', descarte_irregular: 'Parque Miguel Mirizola', esgoto: 'Jardim Sandra', desmatamento: 'Ressaca' };
  for (const [categoria, bairro] of Object.entries(focos)) {
    const dela = base.relatos.filter((r) => r.categoria === categoria);
    const noFoco = dela.filter((r) => r.bairro === bairro).length;
    assert.ok(noFoco / dela.length >= 0.4, `${categoria}: ${noFoco} de ${dela.length} em ${bairro}`);
  }
});

test('o desmatamento se concentra nas áreas de mata', () => {
  const naMata = (r) => FLORESTAS.some((f) => Math.hypot((r.lat - f.lat) * 111, (r.lon - f.lon) * 102) <= f.raioKm + 0.01);
  const fracao = (categoria) => {
    const lista = base.relatos.filter((r) => r.categoria === categoria);
    return lista.filter(naMata).length / lista.length;
  };
  assert.ok(fracao('desmatamento') >= 0.85, `desmatamento: ${fracao('desmatamento')}`);
  for (const c of ['buraco', 'descarte_irregular', 'esgoto']) assert.ok(fracao(c) < 0.4, `${c}: ${fracao(c)}`);
});

test('série mensal: soma por categoria bate com o total e marca o mês incompleto', () => {
  const serie = porMes(base.relatos, base.chuva_mensal);
  assert.equal(serie.length, base.chuva_mensal.length);
  for (const m of serie) assert.equal(Object.values(m.porCategoria).reduce((a, b) => a + b, 0), m.total, m.mes);
  assert.equal(serie.reduce((s, m) => s + m.total, 0), base.relatos.filter((r) => r.status !== 'rejeitado').length);
  assert.ok(serie.at(-1).parcial, 'o mês corrente ainda não terminou');
});

test('categoria por gravidade soma todos os relatos', () => {
  const grupos = porCategoriaNivel(base.relatos);
  assert.equal(grupos.flatMap((g) => g.niveis).reduce((a, b) => a + b, 0), base.relatos.length);
});

test('tendência compara as duas janelas de 30 dias', () => {
  const t = tendencia(base.relatos, FILTROS_INICIAIS, hoje);
  const ultimos60 = base.relatos.filter((r) => diasEntre(r.data, hoje) < 60).length;
  assert.equal(t.recebidos.atual + t.recebidos.anterior, ultimos60);
  if (t.recebidos.anterior) assert.equal(t.recebidos.variacao, Math.round((t.recebidos.atual / t.recebidos.anterior - 1) * 100));
});

test('tendência: o estoque em aberto de hoje bate com o indicador, e todo card tem comparação', () => {
  const t = tendencia(base.relatos, FILTROS_INICIAIS, hoje);
  const kpi = indicadores(filtrarRecorte(base.relatos, FILTROS_INICIAIS, hoje));
  assert.equal(t.abertos.atual, kpi.abertos);
  assert.equal(t.urgentes.atual, kpi.urgentes);
  for (const campo of ['recebidos', 'taxaIA', 'abertos', 'urgentes', 'prazo']) {
    assert.ok(t[campo].variacao != null, `${campo} sem comparação`);
  }
  assert.equal(t.taxaIA.unidade, 'pp');
  assert.ok(t.taxaIA.atual >= 0 && t.taxaIA.atual <= 100);
});

test('fluxo mensal: o estoque cresce com as entradas e cai com as saídas', () => {
  const fluxo = fluxoMensal(base.relatos, base.chuva_mensal, hoje);
  for (let i = 1; i < fluxo.length; i++) {
    assert.equal(fluxo[i].estoque, fluxo[i - 1].estoque + fluxo[i].entradas - fluxo[i].saidas, fluxo[i].mes);
  }
  const kpi = indicadores(base.relatos);
  assert.equal(fluxo.at(-1).estoque, kpi.abertos, 'o estoque de hoje é o total em aberto');
});

test('funil: as etapas somam o que chegou', () => {
  const f = funil(base.relatos);
  assert.equal(f.recebidos, f.barrados + f.aguardando + f.validados);
  assert.equal(f.validados, f.porIA + f.porVizinhos);
  assert.ok(f.resolvidos <= f.validados);
});
