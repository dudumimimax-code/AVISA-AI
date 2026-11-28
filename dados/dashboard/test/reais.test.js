import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { paraRelato } from '../src/reais.js';
import { filtrar, FILTROS_INICIAIS } from '../src/analise.js';

const base = JSON.parse(readFileSync(new URL('../../base_simulada.json', import.meta.url), 'utf8'));

test('linha da planilha vira relato no formato da base', () => {
  const r = paraRelato({ id: 'abc', protocolo: 'AVS-2026-ABC', categoria: 'buraco', nivel: 3, lat: -23.6038, lon: -46.919,
    data: '2026-11-28', status: 'confirmado', validado_por: 'ia', confirmacoes: 0 }, base.bairros);
  assert.equal(r.bairro, 'Centro');
  assert.equal(r.nivel, 3);
  assert.equal(r.real, true);
  assert.equal(filtrar([r], FILTROS_INICIAIS, '2026-11-28').length, 1, 'relato confirmado entra nos validados');
});

test('sem local e sem nível não quebra o painel', () => {
  const r = paraRelato({ id: 'x', categoria: 'esgoto', nivel: null, lat: null, lon: null, data: '2026-11-28T10:00:00',
    status: 'aguardando' }, base.bairros);
  assert.equal(r.nivel, 1);
  assert.equal(r.data, '2026-11-28');
  assert.ok(r.bairro);
});

test('foto só aceita link do Drive', () => {
  const ok = paraRelato({ id: 'a', categoria: 'buraco', data: '2026-11-28', status: 'confirmado', foto: 'https://drive.google.com/file/d/x/view' }, base.bairros);
  const ruim = paraRelato({ id: 'b', categoria: 'buraco', data: '2026-11-28', status: 'confirmado', foto: 'javascript:alert(1)' }, base.bairros);
  assert.equal(ok.foto, 'https://drive.google.com/file/d/x/view');
  assert.equal(ruim.foto, null);
});
