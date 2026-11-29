// Características do local de cada relato: tipo de via, distância até córrego e densidade do bairro.
// SIMULADAS para a demonstração (não há cadastro real de vias, córregos e população por bairro no projeto).
// São calculadas só a partir da localização, então o histórico de treino, a base do painel e os relatos
// reais que chegam pelo app recebem exatamente os mesmos valores para o mesmo ponto.
import { distanciaKm } from './covariaveis.mjs';

// Cursos d'água de traçado ILUSTRATIVO (não é a hidrografia oficial de Cotia), ligando bairros baixos.
export const CORREGOS = [
  {
    nome: 'Córrego 1 (ilustrativo)',
    pontos: [[-23.6342, -46.9447], [-23.6124, -46.9459], [-23.6038, -46.9250], [-23.5850, -46.9150]],
  },
  {
    nome: 'Córrego 2 (ilustrativo)',
    pontos: [[-23.6881, -47.0214], [-23.6819, -47.0369], [-23.6646, -47.0740]],
  },
  {
    nome: 'Córrego 3 (ilustrativo)',
    pontos: [[-23.5822, -46.8862], [-23.5981, -46.8700], [-23.6011, -46.8387]],
  },
];

export const PERTO_CORREGO_KM = 0.3;

// Habitantes por km², valores de REFERÊNCIA para a demonstração (não são dados do IBGE por bairro).
export const DENSIDADE = {
  'Centro': 7800,
  'Portão': 6900,
  'Jardim da Glória': 5200,
  'Atalaia': 5600,
  'Jardim Sandra': 6100,
  'Parque Miguel Mirizola': 7200,
  'Parque Rincão': 4800,
  'Granja Viana': 2100,
  'Ressaca': 900,
  'Caucaia do Alto': 1400,
  'Água Espraiada': 600,
  'Jardim Japão': 500,
};
export const ADENSADO = 4000; // a partir disso, o bairro conta como adensado

export const VIAS = {
  arterial: { valor: 1, rotulo: 'via arterial (tráfego intenso)' },
  coletora: { valor: 0.5, rotulo: 'via coletora (tráfego médio)' },
  local: { valor: 0, rotulo: 'via local' },
  sem_via: { valor: 0, rotulo: 'fora do viário (mata)' },
};

/** Número estável entre 0 e 1 para uma célula do mapa (~500 m): mesmo ponto, mesmo valor. */
function sorteioDaCelula(lat, lon) {
  let h = Math.imul(Math.round(lat * 200) | 0, 73856093) ^ Math.imul(Math.round(lon * 200) | 0, 19349663);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Distância (km) de um ponto até um segmento, na escala do município. */
function distanciaAoSegmento(p, a, b) {
  const kx = 111 * Math.cos((p.lat * Math.PI) / 180);
  const [ax, ay, bx, by, px, py] = [a[1] * kx, a[0] * 111, b[1] * kx, b[0] * 111, p.lon * kx, p.lat * 111];
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function distanciaCorregoKm(lat, lon) {
  let menor = Infinity;
  for (const c of CORREGOS) {
    for (let i = 1; i < c.pontos.length; i++) menor = Math.min(menor, distanciaAoSegmento({ lat, lon }, c.pontos[i - 1], c.pontos[i]));
  }
  return menor;
}

/** Tipo de via da célula: mais vias arteriais perto do centro dos bairros. Desmatamento fica fora do viário. */
export function tipoVia(lat, lon, categoria, bairros) {
  if (categoria === 'desmatamento') return 'sem_via';
  const u = sorteioDaCelula(lat, lon);
  const pertoDoCentro = bairros.some((b) => distanciaKm({ lat, lon }, b) < 0.8);
  const chanceArterial = pertoDoCentro ? 0.4 : 0.15;
  if (u < chanceArterial) return 'arterial';
  if (u < chanceArterial + 0.3) return 'coletora';
  return 'local';
}

/** As três características do local, prontas para o modelo e para a ficha do relato. */
export function caracteristicas({ lat, lon, categoria, bairro }, bairros) {
  const via = tipoVia(lat, lon, categoria, bairros);
  const corregoKm = distanciaCorregoKm(lat, lon);
  const densidade = DENSIDADE[bairro] ?? null;
  return {
    tipo_via: via,
    corrego_m: Math.round(corregoKm * 1000),
    perto_corrego: corregoKm <= PERTO_CORREGO_KM ? 1 : 0,
    densidade,
    bairro_adensado: densidade != null && densidade >= ADENSADO ? 1 : 0,
  };
}
