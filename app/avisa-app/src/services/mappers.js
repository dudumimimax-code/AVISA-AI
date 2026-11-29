// Traduz QUALQUER formato razoável de resposta do backend para o contrato do front.
// Se o time de IA/back devolver nomes diferentes, ajuste só aqui.
import { CONFIG } from '../config';

const pick = (obj, ...keys) => {
  for (const k of keys) if (obj && obj[k] !== undefined && obj[k] !== null) return obj[k];
  return undefined;
};
const unwrap = (raw) => (raw && raw.data && typeof raw.data === 'object' ? raw.data : raw);

const CATEGORIAS_ALIAS = {
  buraco: 'buraco',
  buracos: 'buraco',
  descarte: 'descarte',
  descarte_irregular: 'descarte',
  lixo: 'descarte',
  esgoto: 'esgoto',
  esgoto_ceu_aberto: 'esgoto',
  desmatamento: 'desmatamento',
};

export function normalizarCategoria(v) {
  const s = String(v || '').toLowerCase().trim().replace(/\s+/g, '_');
  return CATEGORIAS_ALIAS[s] || null;
}

export function normalizarNivel(v) {
  if (typeof v === 'number') return v >= 1 && v <= 3 ? v : null;
  const s = String(v ?? '').trim().toUpperCase();
  if (['I', '1', 'LEVE'].includes(s)) return 1;
  if (['II', '2', 'MEDIO', 'MÉDIO'].includes(s)) return 2;
  if (['III', '3', 'URGENTE', 'GRAVE'].includes(s)) return 3;
  return null;
}

export function normalizarStatus(v) {
  const s = String(v || '').toLowerCase().trim();
  // confirmado_ia / precisa_vizinhos: campo `decisao` da API da IA
  if (['confirmado', 'confirmado_ia', 'validado', 'aprovado'].includes(s)) return 'confirmado';
  if (['rejeitado', 'recusado', 'falso', 'invalido', 'inválido'].includes(s)) return 'rejeitado';
  if (['resolvido', 'concluido', 'concluído', 'finalizado'].includes(s)) return 'resolvido';
  if (['em_atendimento', 'em_execucao'].includes(s)) return 'em_atendimento';
  if (['analisando', 'em_analise', 'processando'].includes(s)) return 'analisando';
  return 'aguardando_confirmacao';
}

export function normalizarRelato(raw) {
  const r = unwrap(raw) || {};
  // A API da IA devolve a análise dentro de `ia` e a veracidade como texto (real/suspeita/falsa);
  // o número de 0 a 1 que o app mostra é `ia.confianca`.
  const ia = r.ia && typeof r.ia === 'object' ? r.ia : {};
  const veracidade = [pick(r, 'veracidade', 'confianca', 'confidence', 'score'), pick(ia, 'confianca')].find(
    (v) => typeof v === 'number'
  );
  return {
    id: String(pick(r, 'id', 'relato_id', 'id_relato', '_id') ?? ''),
    categoria: normalizarCategoria(pick(r, 'categoria', 'category', 'tipo') ?? pick(ia, 'categoria')),
    nivel: normalizarNivel(pick(r, 'nivel', 'gravidade', 'level', 'severity') ?? pick(ia, 'nivel')),
    veracidade: typeof veracidade === 'number' ? (veracidade > 1 ? veracidade / 100 : veracidade) : null,
    status: normalizarStatus(pick(r, 'status', 'situacao', 'decisao')),
    protocolo: pick(r, 'protocolo', 'protocol', 'numero_protocolo') ?? null,
    confirmacoes: Number(pick(r, 'confirmacoes', 'confirmations', 'total_confirmacoes') ?? 0),
    confirmacoesNecessarias: Number(
      pick(r, 'confirmacoesNecessarias', 'confirmacoes_necessarias') ?? CONFIG.CONFIRMACOES_NECESSARIAS
    ),
    fotoUrl: pick(r, 'fotoUrl', 'foto_url', 'foto', 'image_url') ?? null,
    endereco: pick(r, 'endereco', 'address', 'local') ?? null,
    distanciaM: pick(r, 'distanciaM', 'distancia_m', 'distancia') ?? null,
    motivo: pick(r, 'motivo', 'reason', 'justificativa') ?? null,
    resolvidoEm: pick(r, 'resolvidoEm', 'resolvido_em', 'resolved_at') ?? null,
    fotoDepoisUrl: pick(r, 'fotoDepoisUrl', 'foto_depois_url', 'foto_depois') ?? null,
  };
}

export function normalizarPontos(raw) {
  const r = unwrap(raw) || {};
  const total = Number(pick(r, 'total', 'pontos', 'points') ?? 0);
  const meta = Number(pick(r, 'meta', 'goal') ?? CONFIG.PONTOS_META);
  return {
    total,
    meta,
    cestaLiberada: Boolean(pick(r, 'cestaLiberada', 'cesta_liberada')) || total >= meta,
    relatos: Number(pick(r, 'relatos', 'total_relatos') ?? 0),
    confirmacoes: Number(pick(r, 'confirmacoes', 'total_confirmacoes') ?? 0),
  };
}

export function normalizarUsuario(raw, fallback = {}) {
  const r = unwrap(raw) || {};
  return {
    id: String(pick(r, 'id', 'usuario_id', '_id') ?? fallback.id ?? ''),
    nome: pick(r, 'nome', 'name') ?? fallback.nome ?? '',
    email: pick(r, 'email') ?? null,
    foto: pick(r, 'foto', 'picture', 'avatar') ?? null,
    // true quando a conta já tem CPF. Contas criadas com Google começam com false.
    cpfCadastrado: Boolean(pick(r, 'cpfCadastrado', 'cpf_cadastrado', 'cpf_verificado')),
    token: pick(r, 'token', 'access_token') ?? null, // sessão emitida pelo BACKEND
    localizacao: fallback.localizacao ?? null,
  };
}

export function normalizarLista(raw) {
  const r = unwrap(raw);
  const arr = Array.isArray(r) ? r : r?.items || r?.tasks || r?.relatos || [];
  return arr.map(normalizarRelato);
}

// ---------- Aba Blog ----------
const TIPOS_BLOG = {
  noticia: 'noticia',
  noticias: 'noticia',
  externa: 'noticia',
  patrocinador: 'patrocinador',
  patrocinado: 'patrocinador',
  patrocinio: 'patrocinador',
  sponsor: 'patrocinador',
  avisa: 'avisa',
  interna: 'avisa',
};

export function normalizarTipoBlog(v) {
  return TIPOS_BLOG[String(v || '').toLowerCase().trim()] || 'noticia';
}

// Só http(s). Um "javascript:..." vindo de terceiros nunca vira link.
const urlSegura = (u) => {
  try {
    const x = new URL(String(u));
    return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : null;
  } catch {
    return null;
  }
};

export function normalizarNoticia(raw) {
  const r = unwrap(raw) || {};
  return {
    id: String(pick(r, 'id', '_id') ?? ''),
    tipo: normalizarTipoBlog(pick(r, 'tipo', 'type', 'categoria')),
    titulo: String(pick(r, 'titulo', 'title') ?? '').trim(),
    fonte: String(pick(r, 'fonte', 'source', 'autor') ?? '').trim(),
    data: pick(r, 'data', 'publicadoEm', 'publicado_em', 'date') ?? null, // ISO: 2026-11-27
    url: urlSegura(pick(r, 'url', 'link')),
    destaque: Boolean(pick(r, 'destaque', 'carrossel', 'featured')), // true = entra no carrossel
    selo: pick(r, 'selo', 'badge') ?? null, // só vale para tipo 'avisa'; os outros têm selo fixo
    imagem: urlSegura(pick(r, 'imagem', 'image', 'foto')),
    credito: pick(r, 'credito', 'credit') ?? null, // autor e licença da foto
  };
}

export function normalizarListaBlog(raw) {
  const r = unwrap(raw);
  const arr = Array.isArray(r) ? r : r?.items || r?.noticias || [];
  return arr
    .map(normalizarNoticia)
    .filter((n) => n.titulo)
    .map((n, i) => ({ ...n, id: n.id || `b-${i}` }));
}

export function normalizarRelatorioIA(raw) {
  const r = unwrap(raw) || {};
  const n = (...k) => Number(pick(r, ...k) ?? 0);
  const lista = (v) => (Array.isArray(v) ? v : []);
  const total = n('total', 'relatos');
  const resolvidos = n('resolvidos');
  return {
    chamada: pick(r, 'chamada') ?? 'Relatório de IA',
    titulo: pick(r, 'titulo', 'title') ?? '',
    resumo: pick(r, 'resumo', 'summary') ?? '',
    periodo: pick(r, 'periodo', 'period') ?? '',
    total,
    resolvidos,
    urgentes: n('urgentes'),
    emAtendimento: n('emAtendimento', 'em_atendimento'),
    percentualResolvidos: total ? Math.round((resolvidos / total) * 100) : 0,
    percepcoes: lista(pick(r, 'percepcoes', 'insights')).map((p) => ({
      icone: p.icone || 'info', // buraco | local | alerta | info
      alerta: Boolean(p.alerta),
      texto: String(p.texto ?? ''),
    })),
    previsaoMes: pick(r, 'previsaoMes', 'previsao_mes') ?? '',
    // insights preditivos: o que pode acontecer em cada bairro no próximo mês
    previsoes: lista(pick(r, 'previsoes', 'previsao')).map((p) => ({
      bairro: String(p.bairro ?? ''),
      categoria: String(p.categoria ?? ''), // buraco | descarte | esgoto | desmatamento
      risco: ['alto', 'medio', 'baixo'].includes(p.risco) ? p.risco : 'medio',
      texto: String(p.texto ?? ''),
      dica: p.dica ? String(p.dica) : '',
    })),
    categorias: lista(r.categorias).map((c) => ({ rotulo: String(c.rotulo ?? c.nome ?? ''), total: Number(c.total ?? 0) })),
    bairros: lista(r.bairros).map((b) => ({ nome: String(b.nome ?? b.rotulo ?? ''), total: Number(b.total ?? 0) })),
    patrocinio: pick(r, 'patrocinio', 'patrocinador') ?? null, // texto do selo "Patrocinado"
  };
}
