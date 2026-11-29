// Previsão de AGRAVAMENTO de cada relato em aberto: a chance de o problema piorar em 30 dias, 6 meses
// e 2 anos, com faixa de incerteza, os fatores que mais pesaram e um texto explicando o fenômeno.
// Sem React e sem DOM, para poder testar com `npm test`. O modelo vem de dados/modelo_risco.json.
import { chanceAgravar } from '../../modelo/cox.mjs';
import {
  AGRAVAMENTO, COVARIAVEIS, HORIZONTES, chuva30Mensal, contarReincidencia, vetor,
} from '../../modelo/covariaveis.mjs';
import { VIAS, caracteristicas } from '../../modelo/territorio.mjs';

export { AGRAVAMENTO, HORIZONTES };

const DIA = 86400000;
const idadeEmDias = (data, hoje) => Math.max(0, Math.round((Date.parse(hoje) - Date.parse(data)) / DIA));

// Matriz de prioridade (página Prioridades): risco ≥ 40% e 60+ dias em aberto = "agir já".
export const MATRIZ = { risco: 0.4, dias: 60 };

// Classes de risco pela chance de agravar em 6 meses.
export const CLASSES = { alto: 0.5, medio: 0.25 };
export const classe = (f180) => (f180 >= CLASSES.alto ? 'alto' : f180 >= CLASSES.medio ? 'medio' : 'baixo');

const percentil = (lista, p) => {
  const ordem = [...lista].sort((a, b) => a - b);
  const i = (ordem.length - 1) * p;
  const baixo = Math.floor(i);
  return ordem[baixo] + (ordem[Math.ceil(i)] - ordem[baixo]) * (i - baixo);
};

/**
 * Variáveis do relato no dia em que chegou: chuva do mês (ou a prevista), reincidência no local e
 * características do local (tipo de via, córrego, densidade do bairro), calculadas pela posição.
 */
export function prepararRelato(r, todos, chuvaMensal, chuvaReserva, bairros = []) {
  const chuva30 = r.chuva_30d ?? chuva30Mensal(r.data, chuvaMensal, chuvaReserva);
  return { ...r, chuva_30d: chuva30, reincidencia: contarReincidencia(r, todos), ...caracteristicas(r, bairros) };
}

const pct = (v) => `${Math.round(v * 100)}%`;
const vezes = (v) => `×${v.toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })}`;

/** Fatores que aumentaram o risco deste relato, do maior efeito para o menor. */
function fatores(p, x, beta) {
  const texto = {
    nivel2: () => 'Gravidade II',
    nivel3: () => 'Gravidade III',
    clima: () => (p.categoria === 'desmatamento'
      ? `Tempo seco (${Math.round(p.chuva_30d)} mm no mês)`
      : `Chuva de ${Math.round(p.chuva_30d)} mm no mês`),
    reincidencia: () => `${p.reincidencia} relato${p.reincidencia > 1 ? 's' : ''} parecido${p.reincidencia > 1 ? 's' : ''} a até 400 m no último ano`,
    via: () => VIAS[p.tipo_via].rotulo[0].toUpperCase() + VIAS[p.tipo_via].rotulo.slice(1),
    corrego: () => `Córrego a ${p.corrego_m} m`,
    adensado: () => `Bairro adensado (${p.densidade.toLocaleString('pt-BR')} hab/km²)`,
  };
  return COVARIAVEIS
    .map((c, k) => ({ id: c.id, efeito: Math.exp(beta[k] * x[k]) }))
    .filter((f) => f.efeito > 1.05)
    .sort((a, b) => b.efeito - a.efeito)
    .map((f) => ({ ...f, texto: texto[f.id](), vezes: vezes(f.efeito) }));
}

/**
 * Avalia um relato já preparado. A chance é condicional: o relato está aberto há `idade` dias sem agravar,
 * e a pergunta é se ele agrava nos próximos 30 dias, 6 meses e 2 anos a partir de hoje.
 */
export function avaliar(p, modelo, hoje) {
  const x = vetor(p);
  const idade = idadeEmDias(p.data, hoje);
  const { grade } = modelo;
  const chance = (beta, h0, horizonte) => chanceAgravar({ curva: h0[p.categoria], grade, beta, x, idade, horizonte });
  const horizontes = HORIZONTES.map((h) => {
    const amostras = modelo.bootstrap.map((b) => chance(b.beta, b.h0, h.dias));
    return { ...h, chance: chance(modelo.beta, modelo.h0, h.dias), faixa: [percentil(amostras, 0.05), percentil(amostras, 0.95)] };
  });
  const f180 = horizontes[1].chance;
  return {
    id: p.id,
    idade,
    horizontes,
    f30: horizontes[0].chance,
    f180,
    f730: horizontes[2].chance,
    classe: classe(f180),
    fatores: fatores(p, x, modelo.beta),
    entrada: { categoria: p.categoria, nivel: p.nivel, chuva_30d: p.chuva_30d, reincidencia: p.reincidencia },
    // Características do local, para a ficha e para o LLM.
    local: { tipo_via: p.tipo_via, corrego_m: p.corrego_m, densidade: p.densidade },
  };
}

/** Avalia todos os relatos em aberto. Devolve um Map id -> avaliação. */
export function avaliarAbertos(abertos, todos, modelo, hoje, chuvaMensal, chuvaReserva, bairros = []) {
  return new Map(abertos.map((r) => [r.id, avaliar(prepararRelato(r, todos, chuvaMensal, chuvaReserva, bairros), modelo, hoje)]));
}

/**
 * Custos de REFERÊNCIA (R$ por ocorrência), ilustrativos para a demonstração: não são preços da Prefeitura de Cotia.
 * `agora`: atender o problema como está hoje. `agravado`: atender depois que ele agravou.
 * Podem ser editados na tela (página Prioridades) para simular outros cenários.
 */
export const CUSTOS_REFERENCIA = {
  buraco: { agora: 400, agravado: 6000, agoraTexto: 'tapa-buraco', agravadoTexto: 'recuperação do trecho da via' },
  descarte_irregular: { agora: 800, agravado: 4000, agoraTexto: 'remoção do lixo', agravadoTexto: 'limpeza de ponto crônico e desobstrução da drenagem' },
  esgoto: { agora: 1500, agravado: 15000, agoraTexto: 'reparo da rede', agravadoTexto: 'contenção de erosão e recuperação do córrego' },
  desmatamento: { agora: 1000, agravado: 20000, agoraTexto: 'fiscalização e isolamento', agravadoTexto: 'combate a queimada e recuperação da área' },
};

/**
 * Economia esperada ao atender agora em vez de esperar 6 meses:
 * esperar custa, em média, F(6m)·agravado + (1 − F(6m))·agora; atender agora custa `agora`.
 * A diferença é F(6m)·(agravado − agora).
 */
export function economia(categoria, f180, custos = CUSTOS_REFERENCIA) {
  const c = custos[categoria];
  return c ? f180 * Math.max(0, c.agravado - c.agora) : 0;
}

/** Soma da economia esperada de uma lista de relatos em aberto (só os que têm previsão). */
export function economiaTotal(relatos, riscos, custos = CUSTOS_REFERENCIA) {
  return relatos.reduce((s, r) => s + (riscos.has(r.id) ? economia(r.categoria, riscos.get(r.id).f180, custos) : 0), 0);
}

// O que acontece fisicamente em cada categoria (base do texto automático e contexto para o LLM).
export const FENOMENO = {
  buraco: 'A água da chuva entra pela falha do asfalto e enfraquece a base da via. O peso dos carros arranca o material solto, e o buraco cresce, mais rápido quando chove.',
  descarte_irregular: 'Lixo deixado na rua atrai mais descarte, porque quem passa entende que ali pode. Com chuva, o material é arrastado para as bocas de lobo e entope a drenagem.',
  esgoto: 'Esgoto correndo a céu aberto encharca e lava o solo. Com chuva, o volume aumenta, as margens sofrem erosão e a contaminação chega ao córrego.',
  desmatamento: 'Área desmatada fica com vegetação seca e exposta. Na seca, um foco de fogo se espalha fácil; sem cobertura, o solo fica sujeito à erosão quando volta a chover.',
};

const ACAO = {
  buraco: { alto: 'Tapa-buraco emergencial e sinalização da via nesta semana.', medio: 'Incluir na próxima rota de tapa-buraco, antes das chuvas.', baixo: 'Manter em observação e agrupar com reparos próximos.' },
  descarte_irregular: { alto: 'Remoção imediata, limpeza das bocas de lobo próximas e fiscalização no ponto.', medio: 'Programar remoção e placa de proibição no local.', baixo: 'Remoção na coleta de rotina.' },
  esgoto: { alto: 'Acionar a concessionária com prioridade e vistoriar as margens do córrego.', medio: 'Abrir chamado na concessionária e acompanhar após a próxima chuva.', baixo: 'Abrir chamado de rotina na concessionária.' },
  desmatamento: { alto: 'Ronda ambiental imediata e aviso à Defesa Civil sobre risco de queimada.', medio: 'Incluir o ponto nas rondas ambientais da semana.', baixo: 'Registrar e verificar na próxima ronda.' },
};

const NOME_CLASSE = { alto: 'alto', medio: 'médio', baixo: 'baixo' };

/** Explicação por regras: sempre funciona, sem internet. É o plano B quando o LLM não responde. */
export function explicarAutomatico(r, a) {
  const [h30, h180, h730] = a.horizontes;
  const faixa = (h) => `faixa de ${pct(h.faixa[0])} a ${pct(h.faixa[1])}`;
  const puxado = a.fatores.length ? ` Pesaram: ${a.fatores.slice(0, 3).map((f) => `${f.texto[0].toLowerCase()}${f.texto.slice(1)} (${f.vezes})`).join(', ')}.` : '';
  return {
    origem: 'automatico',
    fenomeno: FENOMENO[r.categoria],
    curto: `Em 30 dias, ${pct(h30.chance)} de chance de ${AGRAVAMENTO[r.categoria]} (${faixa(h30)}).`,
    medio: `Em 6 meses, ${pct(h180.chance)} (${faixa(h180)}).`,
    longo: `Em 2 anos, ${pct(h730.chance)} (${faixa(h730)}), se nada for feito.`,
    prioridade: `Risco ${NOME_CLASSE[a.classe]} em 6 meses.${puxado}`,
    acao: ACAO[r.categoria][a.classe],
  };
}

/** O que vai para o LLM: só números já calculados e contexto. Ele explica; não recalcula. */
export function pedidoExplicacao(r, a) {
  return {
    categoria: r.categoria,
    agravar_significa: AGRAVAMENTO[r.categoria],
    nivel: r.nivel,
    bairro: r.bairro,
    dias_em_aberto: a.idade,
    chuva_mm_mes: Math.round(a.entrada.chuva_30d ?? 0),
    relatos_parecidos_perto: a.entrada.reincidencia,
    tipo_de_via: VIAS[a.local.tipo_via].rotulo,
    distancia_corrego_m: a.local.corrego_m,
    densidade_bairro_hab_km2: a.local.densidade,
    chances: a.horizontes.map((h) => ({ horizonte: h.rotulo, chance: pct(h.chance), faixa: `${pct(h.faixa[0])}–${pct(h.faixa[1])}` })),
    classe_risco: NOME_CLASSE[a.classe],
    fatores: a.fatores.map((f) => `${f.texto} (${f.vezes})`),
    // O LLM detalha esta ação; não troca por outra nem inventa prazo ou obra.
    acao_base: ACAO[r.categoria][a.classe],
    quem_atende: r.categoria === 'esgoto'
      ? 'a concessionária de saneamento (a prefeitura abre o chamado e acompanha)'
      : r.categoria === 'desmatamento' ? 'a fiscalização ambiental, com a Defesa Civil' : 'a secretaria de obras e zeladoria',
  };
}
