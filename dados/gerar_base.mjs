// Gera a base SIMULADA de relatos de Cotia. Nada aqui é dado real.
// Rodar:  node dados/gerar_base.mjs
// A semente é fixa: rodar de novo produz exatamente os mesmos arquivos.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { anelDoLimite, dentro, maisProximo } from './limite/geometria.mjs';
import { FLORESTAS } from './limite/florestas.mjs';

const SEMENTE = 2026;
const RAIO_KM = 3; // quanto os relatos se afastam do centro do bairro
const FRACAO_NA_MATA = 0.9; // parte do desmatamento que cai em área de floresta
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
// Volume reduzido para o mapa ficar legível: cada categoria tem um foco claro e poucos pontos espalhados.
const VOLUME = {
  buraco: (chuva) => 1.6 + chuva * 0.025,
  descarte_irregular: () => 3.4,
  esgoto: (chuva) => 1.6 + chuva * 0.007,
  desmatamento: (_, mes) => (mes >= 6 && mes <= 9 ? 4 : 1.4), // queimadas na seca
};

// Foco de cada categoria: um bairro concentra boa parte dos relatos, num raio pequeno em volta de um ponto.
// Desmatamento: um foco numa área de mata própria (perto da Ressaca); o resto continua nas outras matas.
const FOCO_MATA = { lat: -23.695, lon: -46.9371, raioKm: 1.2, fracao: 0.45 };
const FOCOS = {
  buraco: { bairro: 'Caucaia do Alto', fracao: 0.55, raioKm: 1.3 },
  descarte_irregular: { bairro: 'Parque Miguel Mirizola', fracao: 0.55, raioKm: 0.9 },
  esgoto: { bairro: 'Jardim Sandra', fracao: 0.5, raioKm: 1 },
};
const acasoFoco = criarSorteio(SEMENTE + 3);

// Chance de um relato validado já estar resolvido (menor = mais casos em aberto no painel).
const FECHA_ANTIGO = 0.85;
const FECHA_RECENTE = 0.5;

// Fotos de exemplo (da internet, as mesmas de ia/fotos_teste) copiadas para dados/dashboard/public/fotos.
// Cada relato fictício recebe uma foto da sua categoria e nível, para a ficha do painel não ficar vazia.
const FOTOS = JSON.parse(readFileSync(new URL('dashboard/public/fotos/indice.json', import.meta.url), 'utf8'));

const CHANCE_NIVEL = {
  buraco: [0.4, 0.4, 0.2],
  descarte_irregular: [0.45, 0.37, 0.18],
  esgoto: [0.25, 0.43, 0.32],
  desmatamento: [0.3, 0.38, 0.32],
};

const acaso = criarSorteio(SEMENTE);
const inteiro = (a, b) => a + Math.floor(acaso() * (b - a + 1));
function sortear(itens, peso) {
  let r = acaso() * itens.reduce((s, i) => s + peso(i), 0);
  for (const i of itens) if ((r -= peso(i)) <= 0) return i;
  return itens.at(-1);
}

// mulberry32: aleatório com semente
function criarSorteio(semente) {
  let estado = semente;
  return () => {
    estado = (estado + 0x6d2b79f5) | 0;
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LIMITE = anelDoLimite(JSON.parse(readFileSync(new URL('limite/cotia_limite.geojson', import.meta.url), 'utf8')));

// Posições usam sorteios próprios, para mexer nelas sem mudar o resto da base.
const acasoPosicao = criarSorteio(SEMENTE + 1);
const acasoMata = criarSorteio(SEMENTE + 2);

// Ponto aleatório (uniforme) num círculo.
function noCirculo(centro, raioKm, sorteio) {
  const distancia = raioKm * Math.sqrt(sorteio());
  const angulo = 2 * Math.PI * sorteio();
  return {
    lat: Number((centro.lat + (distancia * Math.sin(angulo)) / 111).toFixed(5)),
    lon: Number((centro.lon + (distancia * Math.cos(angulo)) / 102).toFixed(5)),
  };
}

// Sorteia um ponto numa área de mata (as maiores recebem mais) e diz qual é o bairro mais próximo.
function pontoNaMata() {
  for (let tentativa = 0; tentativa < 1000; tentativa++) {
    let r = acasoMata() * FLORESTAS.reduce((s, f) => s + f.raioKm ** 2, 0);
    const area = FLORESTAS.find((f) => (r -= f.raioKm ** 2) <= 0) ?? FLORESTAS.at(-1);
    const { lat, lon } = noCirculo(area, area.raioKm, acasoMata);
    if (dentro(lat, lon, LIMITE)) return { bairro: maisProximo(lat, lon, BAIRROS), lat, lon };
  }
  throw new Error('Não achei um ponto de mata dentro de Cotia.');
}

// Sorteia um ponto espalhado pela área do bairro: até RAIO_KM do centro, dentro de
// Cotia e mais perto deste centro do que dos outros.
function pontoNoBairro(bairro) {
  for (let tentativa = 0; tentativa < 1000; tentativa++) {
    const { lat, lon } = noCirculo(bairro, RAIO_KM, acasoPosicao);
    if (dentro(lat, lon, LIMITE) && maisProximo(lat, lon, BAIRROS) === bairro.nome) return { lat, lon };
  }
  throw new Error(`Não achei um ponto dentro de Cotia para ${bairro.nome}.`);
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
      const foco = FOCOS[categoria];
      const noFoco = foco && acasoFoco() < foco.fracao;
      const bairro = noFoco ? BAIRROS.find((b) => b.nome === foco.bairro) : sortear(BAIRROS, (b) => b.peso[categoria]);
      // Em buraco e esgoto, dias depois de chuva forte recebem mais relatos.
      const data = sortear(dias, (d) => (categoria === 'buraco' || categoria === 'esgoto' ? 5 + chuva7d(d) / 4 : 1));
      const nivel = sortear([1, 2, 3], (v) => CHANCE_NIVEL[categoria][v - 1]);
      const idade = Math.round((ms(HOJE) - ms(data)) / DIA);
      for (let n4 = 0; n4 < 4; n4++) acaso(); // reservados: não remover, senão a base inteira muda
      relatos.push({
        categoria,
        nivel,
        bairro: bairro.nome,
        ...(noFoco ? pontoNoFoco(bairro, foco.raioKm) : posicao(categoria, bairro)),
        data,
        chuva_mm_7d: chuva7d(data),
        ...situacao(data, idade, nivel),
      });
    }
  }
}

// Ponto perto do centro do bairro-foco: forma o aglomerado que aparece no mapa de calor.
function pontoNoFoco(bairro, raioKm) {
  for (let tentativa = 0; tentativa < 1000; tentativa++) {
    const { lat, lon } = noCirculo(bairro, raioKm, acasoFoco);
    if (dentro(lat, lon, LIMITE) && maisProximo(lat, lon, BAIRROS) === bairro.nome) return { lat, lon };
  }
  return pontoNoBairro(bairro);
}

// Desmatamento vai quase todo para a mata; as outras categorias ficam nos bairros.
function posicao(categoria, bairro) {
  const urbana = pontoNoBairro(bairro);
  if (categoria === 'desmatamento' && acasoFoco() < FOCO_MATA.fracao) {
    for (let tentativa = 0; tentativa < 1000; tentativa++) {
      const { lat, lon } = noCirculo(FOCO_MATA, FOCO_MATA.raioKm, acasoFoco);
      if (dentro(lat, lon, LIMITE)) return { bairro: maisProximo(lat, lon, BAIRROS), lat, lon };
    }
  }
  return categoria === 'desmatamento' && acasoMata() < FRACAO_NA_MATA ? pontoNaMata() : urbana;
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
  if (prazo <= idade && acaso() < (idade > 120 ? FECHA_ANTIGO : FECHA_RECENTE)) {
    return { ...validado, status: 'resolvido', resolvido_em: iso(ms(data) + prazo * DIA) };
  }
  return { ...validado, status: idade > 4 && acaso() < 0.4 ? 'em_atendimento' : 'confirmado' };
}

relatos.sort((a, b) => a.data.localeCompare(b.data));
let protocolo = 0;
const base = relatos.map((r, i) => {
  const opcoes = FOTOS[r.categoria]?.[r.nivel] || FOTOS[r.categoria]?.todas || [];
  return {
    id: `R${String(i + 1).padStart(4, '0')}`,
    protocolo: r.validado_por ? `AVS-${r.data.slice(0, 4)}-${String(++protocolo).padStart(5, '0')}` : null,
    ...r,
    foto_exemplo: opcoes.length ? opcoes[i % opcoes.length] : null,
  };
});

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
