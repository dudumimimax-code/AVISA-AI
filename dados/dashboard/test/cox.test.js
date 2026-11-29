import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ajustarCox, chanceAgravar, indiceC } from '../../modelo/cox.mjs';
import { clima, contarReincidencia, vetor } from '../../modelo/covariaveis.mjs';

const ler = (nome) => JSON.parse(readFileSync(new URL(`../../${nome}`, import.meta.url), 'utf8'));
const historico = ler('historico_agravamento.json');
const modelo = ler('modelo_risco.json');

test('o histórico tem agravados e censurados (consertados ou em observação)', () => {
  const fins = new Set(historico.casos.map((c) => c.fim));
  assert.deepEqual([...fins].sort(), ['agravou', 'consertado', 'em_observacao']);
  for (const c of historico.casos) {
    assert.ok(c.tempo_dias >= 1, c.id);
    assert.equal(c.agravou, c.fim === 'agravou' ? 1 : 0, c.id);
  }
});

test('o Cox redescobre os efeitos escondidos na simulação', () => {
  const casos = historico.casos.map((c) => ({ t: c.tempo_dias, evento: c.agravou, x: vetor(c), estrato: c.categoria }));
  const { beta, erroPadrao } = ajustarCox(casos);
  historico.efeitos_verdadeiros.forEach((verdadeiro, k) => {
    assert.ok(Math.abs(beta[k] - verdadeiro) < 3 * erroPadrao[k], `β${k}: ${beta[k]} vs ${verdadeiro}`);
  });
});

test('Cox simples: quem tem risco maior agrava antes', () => {
  // Dois grupos que se sobrepõem, mas o de x = 1 tende a agravar antes: β positivo e índice C acima do acaso.
  // (Sem sobreposição o β iria ao infinito, comportamento conhecido do Cox.)
  const casos = [];
  for (let i = 1; i <= 30; i++) {
    casos.push({ t: i, evento: 1, x: [1], estrato: 'a' });
    casos.push({ t: i + 10, evento: i % 3 ? 1 : 0, x: [0], estrato: 'a' });
  }
  const { beta } = ajustarCox(casos);
  assert.ok(beta[0] > 0.5, `β = ${beta[0]}`);
  assert.ok(indiceC(casos, casos.map((c) => c.x[0])) > 0.6);
});

test('o modelo exportado é coerente', () => {
  assert.equal(modelo.beta.length, 4);
  assert.ok(modelo.validacao.indice_c_teste > 0.65, 'ordena bem os casos de teste');
  assert.equal(modelo.bootstrap.length, 60);
  for (const curva of Object.values(modelo.h0)) {
    assert.equal(curva.length, modelo.grade.length);
    curva.forEach((v, i) => i && assert.ok(v >= curva[i - 1], 'risco acumulado nunca diminui'));
  }
});

test('a chance de agravar cresce com o horizonte e com a gravidade', () => {
  const chance = (nivel, horizonte) => chanceAgravar({
    curva: modelo.h0.buraco, grade: modelo.grade, beta: modelo.beta, horizonte,
    x: vetor({ categoria: 'buraco', nivel, chuva_30d: 200, reincidencia: 2 }),
  });
  assert.ok(chance(2, 30) < chance(2, 180) && chance(2, 180) < chance(2, 730));
  assert.ok(chance(1, 180) < chance(2, 180) && chance(2, 180) < chance(3, 180));
  assert.ok(chance(3, 730) <= 1 && chance(1, 30) >= 0);
});

test('clima: chuva pesa para buraco, seca pesa para desmatamento', () => {
  assert.ok(clima('buraco', 250) > clima('buraco', 40));
  assert.ok(clima('desmatamento', 40) > clima('desmatamento', 250));
  assert.equal(clima('esgoto', null), 0);
});

test('reincidência só conta relatos anteriores, da mesma categoria e perto', () => {
  const r = { id: 'a', categoria: 'buraco', data: '2026-05-10', lat: -23.6, lon: -46.9 };
  const outros = [
    r,
    { id: 'b', categoria: 'buraco', data: '2026-03-01', lat: -23.601, lon: -46.9 }, // conta
    { id: 'c', categoria: 'buraco', data: '2026-06-01', lat: -23.6, lon: -46.9 }, // depois: não conta
    { id: 'd', categoria: 'esgoto', data: '2026-03-01', lat: -23.6, lon: -46.9 }, // outra categoria
    { id: 'e', categoria: 'buraco', data: '2026-03-01', lat: -23.65, lon: -46.9 }, // longe
    { id: 'f', categoria: 'buraco', data: '2025-01-01', lat: -23.6, lon: -46.9 }, // mais de 1 ano
  ];
  assert.equal(contarReincidencia(r, outros), 1);
});
