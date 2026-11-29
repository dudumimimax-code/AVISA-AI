// Treina o modelo de agravamento (Cox estratificado por categoria) no histórico simulado
// e exporta tudo que o painel precisa em dados/modelo_risco.json.
// Rodar:  node dados/treinar_modelo.mjs   (ou `npm run treinar` em dados/dashboard)
//
// 1. Validação honesta: treina nos relatos até mai/2025 e mede nos de jun a nov/2025 (split temporal).
// 2. Modelo final: treina em tudo.
// 3. Incerteza: repete o treino em 60 reamostragens (bootstrap); o painel usa os percentis 5% e 95%.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ajustarCox, chanceAgravar, indiceC } from './modelo/cox.mjs';
import { COVARIAVEIS, HORIZONTES, vetor } from './modelo/covariaveis.mjs';

const CORTE_TESTE = '2025-06-01';
const REAMOSTRAGENS = 60;
const SEMENTE = 77;
// Grade de dias onde o risco base é guardado: cobre um relato aberto há 1 ano + horizonte de 2 anos.
const PASSO = 10;
const GRADE = Array.from({ length: 111 }, (_, i) => i * PASSO);

const historico = JSON.parse(readFileSync(new URL('historico_agravamento.json', import.meta.url), 'utf8'));
const paraCaso = (c) => ({ t: c.tempo_dias, evento: c.agravou, x: vetor(c), estrato: c.categoria, data: c.data });
const casos = historico.casos.map(paraCaso);

const arred = (v, d = 5) => Number(v.toPrecision(d));

// Risco previsto em 180 dias, para ordenar os casos no índice C.
const risco180 = (modelo, lista) => lista.map((c) => chanceAgravar({
  curva: modelo.h0[c.estrato], grade: GRADE, beta: modelo.beta, x: c.x, horizonte: 180,
}));

// 1. Validação temporal
const treino = casos.filter((c) => c.data < CORTE_TESTE);
const teste = casos.filter((c) => c.data >= CORTE_TESTE);
const modeloTreino = ajustarCox(treino, { grade: GRADE });
const cTeste = indiceC(teste, risco180(modeloTreino, teste));
const cTreino = indiceC(treino, risco180(modeloTreino, treino));

// 2. Modelo final
const final = ajustarCox(casos, { grade: GRADE });

// 3. Bootstrap
function criarSorteio(semente) {
  let estado = semente;
  return () => {
    estado = (estado + 0x6d2b79f5) | 0;
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const acaso = criarSorteio(SEMENTE);
const bootstrap = [];
for (let b = 0; b < REAMOSTRAGENS; b++) {
  const amostra = casos.map(() => casos[Math.floor(acaso() * casos.length)]);
  const m = ajustarCox(amostra, { grade: GRADE });
  bootstrap.push({
    beta: m.beta.map((v) => arred(v)),
    h0: Object.fromEntries(Object.entries(m.h0).map(([k, curva]) => [k, curva.map((v) => arred(v, 4))])),
  });
}

const modelo = {
  aviso: 'Modelo de DEMONSTRAÇÃO treinado em dados fictícios (dados/historico_agravamento.json). Não descreve Cotia.',
  metodo: 'Cox de riscos proporcionais estratificado por categoria (Breslow), Newton-Raphson; incerteza por bootstrap.',
  treinado_com: { casos: casos.length, agravaram: casos.filter((c) => c.evento).length, periodo: historico.periodo },
  covariaveis: COVARIAVEIS,
  horizontes: HORIZONTES,
  grade: GRADE,
  beta: final.beta.map((v) => arred(v)),
  razoes: COVARIAVEIS.map((c, k) => ({
    id: c.id,
    rotulo: c.rotulo,
    razao: arred(Math.exp(final.beta[k]), 3),
    ic95: [arred(Math.exp(final.beta[k] - 1.96 * final.erroPadrao[k]), 3), arred(Math.exp(final.beta[k] + 1.96 * final.erroPadrao[k]), 3)],
  })),
  h0: Object.fromEntries(Object.entries(final.h0).map(([k, curva]) => [k, curva.map((v) => arred(v, 4))])),
  bootstrap,
  validacao: {
    corte: CORTE_TESTE,
    casos_treino: treino.length,
    casos_teste: teste.length,
    indice_c_treino: arred(cTreino, 3),
    indice_c_teste: arred(cTeste, 3),
  },
};

writeFileSync(fileURLToPath(new URL('modelo_risco.json', import.meta.url)), `${JSON.stringify(modelo)}\n`);
console.log('Razões de risco:', modelo.razoes.map((r) => `${r.rotulo} ×${r.razao} [${r.ic95.join('–')}]`).join('; '));
console.log(`Índice C: treino ${modelo.validacao.indice_c_treino}, teste (jun–nov/2025) ${modelo.validacao.indice_c_teste}.`);
