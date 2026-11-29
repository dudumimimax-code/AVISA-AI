// Variáveis do modelo de agravamento. Usado pelo gerador do histórico, pelo treino e pelo painel,
// para que todos calculem exatamente igual. Só usa informação disponível NO DIA do relato (t0):
// nada do futuro entra (evita vazamento de dados).

export const COVARIAVEIS = [
  { id: 'nivel2', rotulo: 'Gravidade II (médio)' },
  { id: 'nivel3', rotulo: 'Gravidade III (urgente)' },
  { id: 'clima', rotulo: 'Clima desfavorável', detalhe: 'chuva forte; para desmatamento, seca' },
  { id: 'reincidencia', rotulo: 'Reincidência no local', detalhe: 'relatos parecidos a até 400 m no último ano' },
  // Características do local (simuladas, ver territorio.mjs):
  { id: 'via', rotulo: 'Via de tráfego intenso', detalhe: 'arterial = 1; coletora = 0,5; local ou mata = 0' },
  { id: 'corrego', rotulo: 'Perto de córrego', detalhe: 'a até 300 m de um curso d’água' },
  { id: 'adensado', rotulo: 'Bairro adensado', detalhe: '4.000 hab/km² ou mais' },
];

const VALOR_VIA = { arterial: 1, coletora: 0.5 };

// Horizontes da previsão, em dias.
export const HORIZONTES = [
  { id: 'curto', dias: 30, rotulo: '30 dias' },
  { id: 'medio', dias: 180, rotulo: '6 meses' },
  { id: 'longo', dias: 730, rotulo: '2 anos' },
];

// O que conta como "agravar" em cada categoria.
export const AGRAVAMENTO = {
  buraco: 'virar cratera ou causar interdição da via',
  descarte_irregular: 'virar ponto crônico de lixo ou entupir a drenagem',
  esgoto: 'causar erosão, alagamento ou contaminar o córrego',
  desmatamento: 'virar queimada que se espalha ou ampliar a área desmatada',
};

export const RAIO_REINCIDENCIA_KM = 0.4;
const SECA_REFERENCIA_MM = 260; // abaixo disso, o mês é seco para a vegetação

/** Pressão do clima, em centenas de mm: chuva para quem piora com água, falta dela para a mata. */
export function clima(categoria, chuva30) {
  const mm = Number.isFinite(chuva30) ? chuva30 : 0;
  return categoria === 'desmatamento' ? Math.max(0, SECA_REFERENCIA_MM - mm) / 100 : mm / 100;
}

/** Vetor x na ordem de COVARIAVEIS. */
export function vetor({ categoria, nivel, chuva_30d: chuva30, reincidencia, tipo_via: via, perto_corrego: corrego, bairro_adensado: adensado }) {
  return [
    nivel === 2 ? 1 : 0,
    nivel === 3 ? 1 : 0,
    clima(categoria, chuva30),
    Math.log1p(reincidencia || 0),
    VALOR_VIA[via] ?? 0,
    corrego ? 1 : 0,
    adensado ? 1 : 0,
  ];
}

/** Distância aproximada em km (suficiente na escala de um município). */
export function distanciaKm(a, b) {
  const dy = (a.lat - b.lat) * 111;
  const dx = (a.lon - b.lon) * 111 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(dx, dy);
}

const DIA = 86400000;

/** Quantos relatos da mesma categoria, a até 400 m, nos 365 dias ANTES deste. */
export function contarReincidencia(relato, todos) {
  const t0 = Date.parse(relato.data);
  return todos.filter((o) => o !== relato
    && o.id !== relato.id
    && o.categoria === relato.categoria
    && Date.parse(o.data) < t0
    && t0 - Date.parse(o.data) <= 365 * DIA
    && distanciaKm(o, relato) <= RAIO_REINCIDENCIA_KM).length;
}

/** Chuva de 30 dias a partir da chuva mensal: a do mês do relato, proporcional a 30 dias. */
export function chuva30Mensal(data, chuvaMensal, reserva) {
  const mes = data.slice(0, 7);
  const linha = chuvaMensal.find((m) => m.mes === mes);
  if (!linha) return reserva ?? null;
  return (linha.chuva_mm / linha.dias) * 30;
}
