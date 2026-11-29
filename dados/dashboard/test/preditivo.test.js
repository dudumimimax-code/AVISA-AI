import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fila } from '../src/analise.js';
import {
  CUSTOS_REFERENCIA, avaliarAbertos, classe, economia, economiaTotal, explicarAutomatico, pedidoExplicacao,
} from '../src/preditivo.js';

const ler = (nome) => JSON.parse(readFileSync(new URL(`../../${nome}`, import.meta.url), 'utf8').replace(/^﻿/, ''));
const base = ler('base_simulada.json');
const modelo = ler('modelo_risco.json');
const hoje = base.gerado_para;
const abertos = fila(base.relatos, hoje);
const riscos = avaliarAbertos(abertos, base.relatos, modelo, hoje, base.chuva_mensal, base.previsao_chuva.chuva_mm, base.bairros);

test('todo relato em aberto recebe previsão nos 3 horizontes', () => {
  assert.equal(riscos.size, abertos.length);
  for (const a of riscos.values()) {
    assert.ok(a.f30 <= a.f180 && a.f180 <= a.f730, a.id);
    for (const h of a.horizontes) {
      assert.ok(h.chance >= 0 && h.chance <= 1, a.id);
      assert.ok(h.faixa[0] <= h.faixa[1], a.id);
    }
    assert.equal(a.classe, classe(a.f180));
  }
});

test('as classes de risco não ficam todas iguais', () => {
  const classes = new Set([...riscos.values()].map((a) => a.classe));
  assert.ok(classes.size >= 2, [...classes].join());
});

test('relato real sem chuva nem histórico não quebra', () => {
  const real = { id: 'X1', categoria: 'esgoto', nivel: 2, data: '2026-12-20', lat: -23.6, lon: -46.9, chuva_mm_7d: null, real: true };
  const [a] = avaliarAbertos([real], [real, ...base.relatos], modelo, '2026-12-22', base.chuva_mensal, 212, base.bairros).values();
  assert.equal(a.entrada.chuva_30d, 212);
  assert.ok(a.f180 > 0 && a.f180 < 1);
});

test('texto automático e pedido ao LLM trazem os números calculados', () => {
  const r = abertos[0];
  const a = riscos.get(r.id);
  const texto = explicarAutomatico(r, a);
  for (const campo of ['fenomeno', 'curto', 'medio', 'longo', 'prioridade', 'acao']) assert.ok(texto[campo], campo);
  assert.match(texto.medio, new RegExp(`${Math.round(a.f180 * 100)}%`));
  const pedido = pedidoExplicacao(r, a);
  assert.equal(pedido.chances.length, 3);
  assert.equal(pedido.categoria, r.categoria);
});

test('economia: esperar custa mais quanto maior a chance de agravar', () => {
  assert.equal(economia('buraco', 0), 0);
  assert.equal(economia('buraco', 0.5), 0.5 * (CUSTOS_REFERENCIA.buraco.agravado - CUSTOS_REFERENCIA.buraco.agora));
  assert.ok(economia('esgoto', 0.6) > economia('esgoto', 0.3));
  const custos = { ...CUSTOS_REFERENCIA, buraco: { agora: 100, agravado: 1100 } };
  assert.equal(economia('buraco', 0.2, custos), 200, 'aceita custos editados');
  const total = economiaTotal(abertos, riscos);
  assert.ok(total > 0);
  assert.equal(Math.round(total), Math.round(abertos.reduce((s, r) => s + economia(r.categoria, riscos.get(r.id).f180), 0)));
});
