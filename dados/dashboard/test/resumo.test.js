import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fila, insights, prever } from '../src/analise.js';
import { CUSTOS_REFERENCIA, avaliarAbertos } from '../src/preditivo.js';
import { montarFatos, resumoAutomatico } from '../src/resumo.js';
import { lerResumo, resumoValido } from '../servidor/explicar.mjs';

const ler = (nome) => JSON.parse(readFileSync(new URL(`../../${nome}`, import.meta.url), 'utf8').replace(/^﻿/, ''));
const base = ler('base_simulada.json');
const modelo = ler('modelo_risco.json');
const hoje = base.gerado_para;
const todos = base.relatos;
const riscos = avaliarAbertos(fila(todos, hoje), todos, modelo, hoje, base.chuva_mensal, 212, base.bairros);
const frases = insights(base);
const fatos = montarFatos({ todos, base, hoje, riscos, custos: CUSTOS_REFERENCIA, previsao: prever(base), frases });

test('os fatos do resumo batem com o painel e passam na validação do servidor', () => {
  assert.ok(resumoValido(fatos), `tamanho ${JSON.stringify(fatos).length}`);
  const q = fatos.fila;
  assert.equal(q.relatos_em_aberto, fila(todos, hoje).length);
  assert.equal(q.risco_alto_de_piorar_em_6_meses + q.risco_medio + q.risco_baixo, q.relatos_em_aberto);
  assert.match(q.custo_evitado_se_atender_agora, /^R\$ \d+ mil$/);
  assert.equal(q.bairros_com_mais_risco.length, 3);
  assert.match(fatos.proximo_mes.mes, /^[a-z]{3}\/\d{2}$/);
  assert.equal(fatos.leituras_automaticas.length, 3);
});

test('o resumo automático sempre tem manchete e 3 pontos', () => {
  const r = resumoAutomatico(fatos, frases);
  assert.ok(r.manchete.includes(String(fatos.fila.relatos_em_aberto)));
  assert.equal(r.pontos.length, 3);
});

test('o resumo do LLM é conferido: 3 pontos e só números dos fatos', () => {
  const q = fatos.fila;
  const bom = {
    manchete: `${q.relatos_em_aberto} relatos em aberto e ${q.agir_ja} para agir já.`,
    pontos: [1, 2, 3].map((i) => ({ titulo: `Ponto ${['um', 'dois', 'três'][i - 1]}`, texto: `Custo evitado: ${q.custo_evitado_se_atender_agora}.`, acao: 'Priorizar a rota.' })),
  };
  const lido = lerResumo('groq', { choices: [{ message: { content: JSON.stringify(bom) } }] }, fatos);
  assert.equal(lido.pontos.length, 3);

  const inventado = { ...bom, manchete: 'Fila cresceu 987% em 4321 bairros.' };
  assert.throws(() => lerResumo('groq', { choices: [{ message: { content: JSON.stringify(inventado) } }] }, fatos), /987|4321/);
  const urgencia = { ...bom, pontos: [{ ...bom.pontos[0], acao: 'Resolver imediatamente.' }, ...bom.pontos.slice(1)] };
  assert.throws(() => lerResumo('groq', { choices: [{ message: { content: JSON.stringify(urgencia) } }] }, fatos), /imediatamente/);
  const campo = { ...bom, manchete: `${q.relatos_em_aberto} relatos, leitura indica piora.` };
  assert.throws(() => lerResumo('groq', { choices: [{ message: { content: JSON.stringify(campo) } }] }, fatos), /leitura indica/);
  const curto = { ...bom, pontos: bom.pontos.slice(0, 2) };
  assert.throws(() => lerResumo('groq', { choices: [{ message: { content: JSON.stringify(curto) } }] }, fatos), /3 pontos/);
});
