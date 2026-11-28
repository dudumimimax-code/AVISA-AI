// Gera a base SIMULADA de relatos de Cotia. Nada aqui é dado real.
// Rodar:  node dados/gerar_base.mjs
// A semente é fixa: rodar de novo produz exatamente os mesmos arquivos.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { anelDoLimite, dentro } from './limite/geometria.mjs';

const SEMENTE = 2026;
const HOJE = '2026-11-28';
const INICIO = '2025-12-01';

// Coordenadas aproximadas do centro de cada bairro (OpenStreetMap, © colaboradores).
// `peso` é inventado: quanto cada bairro aparece em cada categoria.
const BAIRROS = [
  { nome: 'Centro', lat: -23.6038, lon: -46.919, peso: { buraco: 16, descarte_irregular: 12, esgoto: 5, desmatamento: 1 } },
  { nome: 'Portão', lat: -23.601, lon: -46.9079, peso: { buraco: 13, descarte_irregular: 10, esgoto: 7, desmatamento: 2 } },
  { nome: 'Granja Viana', lat: -23.5981, lon: -46.853, peso: { buraco: 14, descarte_irregular: 8, esgoto: 3, desmatamento: 9 } },
  { nome: 'Jardim da Glória', lat: -23.6011, lon: -46.8387, peso: { buraco: 8, descarte_irregular: 6, esgoto: 4, desmatamento: 3 } },
  { nome: 'Atalaia', lat: -23.6124, lon: -46.9459, peso: { buraco: 9, descarte_irregular: 11, esgoto: 12, desmatamento: 5 } },
  { nome: 'Jardim Sandra', lat: -23.6342, lon: -46.9447, peso: { buraco: 6, descarte_irregular: 8, esgoto: 13, desmatamento: 6 } },
  { nome: 'Parque Miguel Mirizola', lat: -23.581, lon: -46.9167, peso: { buraco: 9, descarte_irregular: 9, esgoto: 9, desmatamento: 3 } },
  { nome: 'Parque Rincão', lat: -23.5822, lon: -46.8862, peso: { buraco: 7, descarte_irregular: 7, esgoto: 6, desmatamento: 4 } },
  { nome: 'Ressaca', lat: -23.6806, lon: -46.8966, peso: { buraco: 4, descarte_irregular: 8, esgoto: 7, desmatamento: 12 } },
  { nome: 'Caucaia do Alto', lat: -23.6881, lon: -47.0214, peso: { buraco: 10, descarte_irregular: 9, esgoto: 10, desmatamento: 15 } },
  { nome: 'Água Espraiada', lat: -23.6819, lon: -47.0369, peso: { buraco: 3, descarte_irregular: 5, esgoto: 8, desmatamento: 11 } },
  { nome: 'Jardim Japão', lat: -23.6646, lon: -47.074, peso: { buraco: 3, descarte_irregular: 4, esgoto: 6, desmatamento: 8 } },
];

// Chuva mensal inventada (mm), com verão chuvoso e inverno seco.
const CHUVA_MES = { 1: 255, 2: 225, 3: 185, 4: 85, 5: 70, 6: 55, 7: 42, 8: 36, 9: 82, 10: 128, 11: 150, 12: 212 };

// Relatos esperados por mês em cada categoria.
const VOLUME = {
  buraco: (chuva) => 3.5 + chuva * 0.055,
  descarte_irregular: () => 7.5,
  esgoto: (chuva) => 3.5 + chuva * 0.016,
  desmatamento: (_, mes) => (mes >= 6 && mes <= 9 ? 9 : 3), // queimadas na seca
};

const CHANCE_NIVEL = {
  buraco: [0.4, 0.4, 0.2],
  descarte_irregular: [0.45, 0.37, 0.18],
  esgoto: [0.25, 0.43, 0.32],
  desmatamento: [0.3, 0.38, 0.32],
};

// mulberry32: aleatório com semente
let estado = SEMENTE;
function acaso() {
  estado = (estado + 0x6d2b79f5) | 0;
  let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const inteiro = (a, b) => a + Math.floor(acaso() * (b - a + 1));
const normal = () => Math.sqrt(-2 * Math.log(1 - acaso())) * Math.cos(2 * Math.PI * acaso());
function sortear(itens, peso) {
  let r = acaso() * itens.reduce((s, i) => s + peso(i), 0);
  for (const i of itens) if ((r -= peso(i)) <= 0) return i;
  return itens.at(-1);
}

const LIMITE = anelDoLimite(JSON.parse(readFileSync(new URL('limite/cotia_limite.geojson', import.meta.url), 'utf8')));

// Ponto que cairia fora de Cotia é puxado para perto do centro do bairro, sem novo sorteio.
function dentroDeCotia(bairro, dLat, dLon) {
  for (const k of [1, 0.75, 0.5, 0.25, 0]) {
    const lat = Number((bairro.lat + dLat * k).toFixed(5));
    const lon = Number((bairro.lon + dLon * k).toFixed(5));
    if (dentro(lat, lon, LIMITE)) return { lat, lon };
  }
  throw new Error(`O centro de ${bairro.nome} está fora do limite do município.`);
}

const DIA = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const ms = (data) => Date.parse(`${data}T00:00:00Z`);

// Chuva dia a dia: dias chuvosos sorteados, escalados para fechar o total do mês.
const chuvaDia = new Map();
const meses = [];
for (let t = ms(INICIO); t <= ms(HOJE); t += DIA) {
  const chave = iso(t).slice(0, 7);
  if (meses.at(-1)?.chave !== chave) meses.push({ chave, dias: [] });
  meses.at(-1).dias.push(iso(t));
}
const chuvaMensal = meses.map(({ chave, dias }) => {
  const [ano, mes] = chave.split('-').map(Number);
  const diasNoMes = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const total = CHUVA_MES[mes] * (0.9 + acaso() * 0.2) * (dias.length / diasNoMes);
  const bruto = dias.map(() => (acaso() < Math.min(0.65, CHUVA_MES[mes] / 380) ? -Math.log(1 - acaso()) : 0));
  const soma = bruto.reduce((a, b) => a + b, 0) || 1;
  dias.forEach((d, i) => chuvaDia.set(d, (bruto[i] / soma) * total));
  return { mes: chave, chuva_mm: Math.round(total), dias: dias.length };
});

const chuva7d = (data) => {
  let s = 0;
  for (let i = 0; i < 7; i++) s += chuvaDia.get(iso(ms(data) - i * DIA)) ?? 0;
  return Math.round(s);
};

const relatos = [];
for (const [i, { chave, dias }] of meses.entries()) {
  const mes = Number(chave.slice(5));
  const { chuva_mm } = chuvaMensal[i];
  const fracao = dias.length / new Date(Date.UTC(Number(chave.slice(0, 4)), mes, 0)).getUTCDate();
  for (const [categoria, volume] of Object.entries(VOLUME)) {
    const chuvaCheia = chuva_mm / fracao;
    const n = Math.round(volume(chuvaCheia, mes) * fracao * (0.85 + acaso() * 0.3));
    for (let k = 0; k < n; k++) {
      const bairro = sortear(BAIRROS, (b) => b.peso[categoria]);
      // Em buraco e esgoto, dias depois de chuva forte recebem mais relatos.
      const data = sortear(dias, (d) => (categoria === 'buraco' || categoria === 'esgoto' ? 5 + chuva7d(d) / 4 : 1));
      const nivel = sortear([1, 2, 3], (v) => CHANCE_NIVEL[categoria][v - 1]);
      const idade = Math.round((ms(HOJE) - ms(data)) / DIA);
      relatos.push({
        categoria,
        nivel,
        bairro: bairro.nome,
        ...dentroDeCotia(bairro, normal() * 0.0042, normal() * 0.0048),
        data,
        chuva_mm_7d: chuva7d(data),
        ...situacao(data, idade, nivel),
      });
    }
  }
}

function situacao(data, idade, nivel) {
  const base = { status: 'rejeitado', validado_por: null, confirmacoes: 0, resolvido_em: null };
  if (acaso() < 0.07) return base;
  const porIA = acaso() < 0.64;
  if (!porIA && idade <= 12 && acaso() < 0.7) {
    return { ...base, status: 'aguardando', confirmacoes: inteiro(0, 2) };
  }
  const validado = {
    ...base,
    validado_por: porIA ? 'ia' : 'vizinhos',
    confirmacoes: porIA ? inteiro(0, 2) : inteiro(3, 6),
  };
  // Urgentes são resolvidos mais rápido; parte nunca é resolvida no período.
  const prazo = Math.max(2, Math.round({ 1: 48, 2: 32, 3: 17 }[nivel] * (0.3 - Math.log(1 - acaso()) * 0.75)));
  if (prazo <= idade && acaso() < (idade > 120 ? 0.97 : 0.84)) {
    return { ...validado, status: 'resolvido', resolvido_em: iso(ms(data) + prazo * DIA) };
  }
  return { ...validado, status: idade > 4 && acaso() < 0.4 ? 'em_atendimento' : 'confirmado' };
}

relatos.sort((a, b) => a.data.localeCompare(b.data));
let protocolo = 0;
const base = relatos.map((r, i) => ({
  id: `R${String(i + 1).padStart(4, '0')}`,
  protocolo: r.validado_por ? `AVS-${r.data.slice(0, 4)}-${String(++protocolo).padStart(5, '0')}` : null,
  ...r,
}));

const saida = (nome) => fileURLToPath(new URL(nome, import.meta.url));
writeFileSync(
  saida('base_simulada.json'),
  `${JSON.stringify({
    aviso: 'DADOS FICTÍCIOS, gerados por dados/gerar_base.mjs para demonstração. Não representam Cotia.',
    municipio: 'Cotia/SP',
    gerado_para: HOJE,
    // Chuva inventada para o mês seguinte, usada na previsão.
    previsao_chuva: { mes: '2026-12', chuva_mm: CHUVA_MES[12] },
    bairros: BAIRROS.map(({ nome, lat, lon }) => ({ nome, lat, lon })),
    chuva_mensal: chuvaMensal,
    relatos: base,
  }, null, 1)}\n`,
);
const colunas = Object.keys(base[0]);
writeFileSync(
  saida('base_simulada.csv'),
  `${[colunas.join(','), ...base.map((r) => colunas.map((c) => r[c] ?? '').join(','))].join('\n')}\n`,
);
console.log(`${base.length} relatos simulados em ${BAIRROS.length} bairros (${INICIO} a ${HOJE}).`);
