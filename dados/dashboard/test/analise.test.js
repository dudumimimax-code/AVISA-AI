import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CATEGORIAS, FILTROS_INICIAIS, STATUS,
  fila, filtrar, filtrarRecorte, indicadores, insights, porBairro, porMes, prever, regressao, resolvidos,
} from '../src/analise.js';
import { anelDoLimite, dentro } from '../../limite/geometria.mjs';

const base = JSON.parse(readFileSync(new URL('../../base_simulada.json', import.meta.url), 'utf8'));
const hoje = base.gerado_para;

test('a base é coerente', () => {
  assert.ok(base.relatos.length >= 250, 'o plano pede cerca de 300 relatos');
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
  const f = { ...FILTROS_INICIAIS, periodo: '30', categoria: 'esgoto' };
  const lista = filtrar(base.relatos, f, hoje);
  assert.ok(lista.length > 0);
  assert.ok(lista.every((r) => r.categoria === 'esgoto' && r.data > '2026-10-29'));
  assert.ok(lista.every((r) => !['rejeitado', 'aguardando'].includes(r.status)));
});

test('indicadores e somas fecham', () => {
  const recorte = filtrarRecorte(base.relatos, FILTROS_INICIAIS, hoje);
  const k = indicadores(recorte);
  assert.equal(k.recebidos, base.relatos.length);
  assert.equal(k.validados, k.abertos + k.resolvidos);
  const validos = filtrar(base.relatos, FILTROS_INICIAIS, hoje);
  assert.equal(porMes(validos, base.chuva_mensal, '365', hoje).reduce((s, m) => s + m.total, 0), validos.length);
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

test('previsão soma o total da cidade e cresce com a chuva', () => {
  const p = prever(base);
  assert.ok(p.b > 0);
  assert.ok(Math.abs(p.bairros.reduce((s, b) => s + b.esperado, 0) - p.total) < 1e-6);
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
  assert.equal(r.lista.length, k.resolvidos);
  assert.equal(r.medianaDias, k.medianaDias);
  assert.ok(r.lista.every((x) => x.status === 'resolvido' && x.dias > 0));
  for (let i = 1; i < r.lista.length; i++) assert.ok(r.lista[i - 1].resolvido_em >= r.lista[i].resolvido_em);
  for (const grupo of [r.porCategoria, r.porNivel]) {
    assert.equal(grupo.reduce((s, g) => s + g.resolvidos, 0), r.lista.length);
    assert.equal(grupo.reduce((s, g) => s + g.validados, 0), r.validados);
  }
  assert.equal(resolvidos([], hoje).medianaDias, null);
});

test('bairros e relatos ficam dentro do limite de Cotia', () => {
  const anel = anelDoLimite(JSON.parse(readFileSync(new URL('../../limite/cotia_limite.geojson', import.meta.url), 'utf8')));
  assert.ok(!dentro(-23.5505, -46.6333, anel), 'o centro de São Paulo não é Cotia');
  for (const p of [...base.bairros, ...base.relatos]) assert.ok(dentro(p.lat, p.lon, anel), p.id ?? p.nome);
});
