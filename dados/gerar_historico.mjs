// Gera o HISTÓRICO SIMULADO de agravamento usado para treinar o modelo preditivo. Nada aqui é dado real.
// Rodar:  node dados/gerar_historico.mjs   (ou `npm run gerar:historico` em dados/dashboard)
//
// São 3 anos de relatos ANTERIORES à base do painel (dez/2022 a nov/2025). Para cada relato, sabemos:
// - como ele era no dia do relato (categoria, nível, chuva, reincidência no local);
// - quantos dias levou até AGRAVAR, ou até sair da observação sem agravar (consertado pela prefeitura
//   ou ainda em observação no fim do período). Esses dois últimos são os casos "censurados".
//
// A semente é fixa: rodar de novo produz exatamente o mesmo arquivo.
// Não depende de gerar_base.mjs (a base do painel continua igual).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { COVARIAVEIS, chuva30Mensal, contarReincidencia, vetor } from './modelo/covariaveis.mjs';
import { caracteristicas } from './modelo/territorio.mjs';
import { maisProximo } from './limite/geometria.mjs';

const SEMENTE = 4242;
const INICIO = '2022-12-01';
const FIM = '2025-11-30';
const TOTAL = 3000;

// Efeitos "verdadeiros" escondidos na simulação, na ordem de COVARIAVEIS.
// O treino não os conhece: se o Cox estiver certo, ele deve redescobri-los (ver o teste cox.test.js).
// Gravidade II, III, clima, reincidência, via de tráfego intenso, perto de córrego, bairro adensado.
const BETA_VERDADEIRO = [0.45, 0.9, 0.35, 0.4, 0.5, 0.45, 0.3];

// Tempo até agravar: Weibull por categoria (escala em dias; forma > 1 = o risco cresce com o tempo).
// Escalas maiores que antes porque as características do local também somam risco.
const WEIBULL = {
  buraco: { escala: 1380, forma: 1.15 },
  descarte_irregular: { escala: 1740, forma: 1.1 },
  esgoto: { escala: 1960, forma: 1.2 },
  desmatamento: { escala: 2320, forma: 1.1 },
};
// Quanto a prefeitura demora para consertar (média em dias, por nível); parte nunca é consertada.
const CONSERTO_MEDIA = { 1: 160, 2: 110, 3: 60 };
const NUNCA_CONSERTA = 0.3;

const CHANCE_NIVEL = {
  buraco: [0.4, 0.4, 0.2],
  descarte_irregular: [0.45, 0.37, 0.18],
  esgoto: [0.25, 0.43, 0.32],
  desmatamento: [0.3, 0.38, 0.32],
};
const PESO_CATEGORIA = { buraco: 0.34, descarte_irregular: 0.28, esgoto: 0.22, desmatamento: 0.16 };
// Chuva mensal inventada (mm): verão chuvoso e inverno seco, como na base do painel.
const CHUVA_MES = { 1: 255, 2: 225, 3: 185, 4: 85, 5: 70, 6: 55, 7: 42, 8: 36, 9: 82, 10: 128, 11: 150, 12: 212 };

// mulberry32: aleatório com semente (mesmo gerador de gerar_base.mjs)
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
const sortear = (pesos) => {
  let r = acaso() * Object.values(pesos).reduce((a, b) => a + b, 0);
  for (const [k, p] of Object.entries(pesos)) if ((r -= p) <= 0) return k;
  return Object.keys(pesos).at(-1);
};
const exponencial = () => -Math.log(1 - acaso());

function noCirculo(centro, raioKm) {
  const d = raioKm * Math.sqrt(acaso());
  const a = 2 * Math.PI * acaso();
  return {
    lat: Number((centro.lat + (d * Math.sin(a)) / 111).toFixed(5)),
    lon: Number((centro.lon + (d * Math.cos(a)) / 102).toFixed(5)),
  };
}

const base = JSON.parse(readFileSync(new URL('base_simulada.json', import.meta.url), 'utf8').replace(/^﻿/, ''));
const BAIRROS = base.bairros;

const DIA = 86400000;
const ms = (d) => Date.parse(`${d}T00:00:00Z`);
const iso = (t) => new Date(t).toISOString().slice(0, 10);

// Chuva de cada mês do período.
const chuvaMensal = [];
for (let t = ms(INICIO); t <= ms(FIM);) {
  const d = new Date(t);
  const mes = iso(t).slice(0, 7);
  const dias = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  chuvaMensal.push({ mes, chuva_mm: Math.round(CHUVA_MES[d.getUTCMonth() + 1] * (0.8 + acaso() * 0.4)), dias });
  t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
}

// Pontos críticos por categoria: boa parte dos relatos cai perto deles, o que gera reincidência.
const CRITICOS = Object.fromEntries(Object.keys(WEIBULL).map((c) => [
  c,
  Array.from({ length: 6 }, () => noCirculo(BAIRROS[Math.floor(acaso() * BAIRROS.length)], 2.5)),
]));

const dias = Math.round((ms(FIM) - ms(INICIO)) / DIA);
const relatos = [];
for (let i = 0; i < TOTAL; i++) {
  const categoria = sortear(PESO_CATEGORIA);
  // Buraco e esgoto aparecem mais nos meses chuvosos; desmatamento, na seca.
  let data;
  for (;;) {
    data = iso(ms(INICIO) + Math.floor(acaso() * (dias + 1)) * DIA);
    const chuva = CHUVA_MES[Number(data.slice(5, 7))];
    const peso = categoria === 'desmatamento' ? (300 - chuva) / 300 : categoria === 'descarte_irregular' ? 0.6 : chuva / 260;
    if (acaso() < peso) break;
  }
  const local = acaso() < 0.45
    ? noCirculo(CRITICOS[categoria][Math.floor(acaso() * 6)], 0.3)
    : noCirculo(BAIRROS[Math.floor(acaso() * BAIRROS.length)], 2.5);
  const nivel = 1 + Number(sortear({ 0: CHANCE_NIVEL[categoria][0], 1: CHANCE_NIVEL[categoria][1], 2: CHANCE_NIVEL[categoria][2] }));
  relatos.push({ categoria, nivel, data, ...local, chuva_30d: Math.round(chuva30Mensal(data, chuvaMensal)) });
}
relatos.sort((a, b) => a.data.localeCompare(b.data));
relatos.forEach((r, i) => { r.id = `H${String(i + 1).padStart(4, '0')}`; });

// Reincidência só olha para trás no tempo (nada do futuro entra).
for (const r of relatos) r.reincidencia = contarReincidencia(r, relatos);
// Características do local (tipo de via, córrego, densidade), as mesmas que o painel calcula para cada ponto.
for (const r of relatos) Object.assign(r, caracteristicas({ ...r, bairro: maisProximo(r.lat, r.lon, BAIRROS) }, BAIRROS));

const casos = relatos.map((r) => {
  const eta = vetor(r).reduce((s, v, k) => s + v * BETA_VERDADEIRO[k], 0);
  const { escala, forma } = WEIBULL[r.categoria];
  const agravaEm = escala * (exponencial() / Math.exp(eta)) ** (1 / forma);
  const consertaEm = acaso() < NUNCA_CONSERTA ? Infinity : CONSERTO_MEDIA[r.nivel] * exponencial();
  const observadoAte = (ms(FIM) - ms(r.data)) / DIA;
  const fim = Math.min(agravaEm, consertaEm, observadoAte);
  return {
    id: r.id,
    categoria: r.categoria,
    nivel: r.nivel,
    data: r.data,
    lat: r.lat,
    lon: r.lon,
    chuva_30d: r.chuva_30d,
    reincidencia: r.reincidencia,
    tipo_via: r.tipo_via,
    perto_corrego: r.perto_corrego,
    bairro_adensado: r.bairro_adensado,
    tempo_dias: Math.max(1, Math.ceil(fim)),
    agravou: fim === agravaEm ? 1 : 0,
    fim: fim === agravaEm ? 'agravou' : fim === consertaEm ? 'consertado' : 'em_observacao',
  };
});

const saida = fileURLToPath(new URL('historico_agravamento.json', import.meta.url));
writeFileSync(saida, `${JSON.stringify({
  aviso: 'DADOS FICTÍCIOS, gerados por dados/gerar_historico.mjs para treinar o modelo de demonstração. Não representam Cotia.',
  periodo: { inicio: INICIO, fim: FIM },
  covariaveis: COVARIAVEIS.map((c) => c.id),
  // Efeitos escondidos na simulação; o treino não os lê, só o teste compara.
  efeitos_verdadeiros: BETA_VERDADEIRO,
  chuva_mensal: chuvaMensal,
  casos,
}, null, 1)}\n`);

const conta = (f) => casos.filter((c) => c.fim === f).length;
console.log(`${casos.length} casos: ${conta('agravou')} agravaram, ${conta('consertado')} consertados antes, ${conta('em_observacao')} ainda em observação.`);
