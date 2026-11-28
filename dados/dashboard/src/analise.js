// Contas do dashboard. Sem React e sem DOM, para poder testar com `npm test`.

// Cores validadas para daltonismo (scripts de visualização, modo claro, todos os pares).
export const CATEGORIAS = [
  { id: 'buraco', rotulo: 'Buraco', cor: '#eb6834' },
  { id: 'descarte_irregular', rotulo: 'Descarte irregular', cor: '#4a3aa7' },
  { id: 'esgoto', rotulo: 'Esgoto', cor: '#2a78d6' },
  { id: 'desmatamento', rotulo: 'Desmatamento e queimada', cor: '#1baa7a' },
];

export const NIVEIS = { 1: 'I · leve', 2: 'II · médio', 3: 'III · urgente' };

export const STATUS = {
  aguardando: 'Aguardando vizinhos',
  confirmado: 'Confirmado',
  em_atendimento: 'Em atendimento',
  resolvido: 'Resolvido',
  rejeitado: 'Rejeitado',
};

export const SITUACOES = {
  validados: { rotulo: 'Validados', status: ['confirmado', 'em_atendimento', 'resolvido'] },
  abertos: { rotulo: 'Em aberto', status: ['confirmado', 'em_atendimento'] },
  resolvidos: { rotulo: 'Resolvidos', status: ['resolvido'] },
  aguardando: { rotulo: 'Aguardando vizinhos', status: ['aguardando'] },
  todos: { rotulo: 'Todos, com rejeitados', status: Object.keys(STATUS) },
};

export const PERIODOS = { 30: 'Últimos 30 dias', 90: 'Últimos 90 dias', 365: 'Últimos 12 meses' };

export const FILTROS_INICIAIS = { periodo: '365', categoria: '', nivel: '', bairro: '', situacao: 'validados' };

const DIA = 86400000;
export const diasEntre = (de, ate) => Math.round((Date.parse(ate) - Date.parse(de)) / DIA);

/** Filtra tudo menos a situação (usado nos indicadores, que comparam situações). */
export function filtrarRecorte(relatos, filtros, hoje) {
  return relatos.filter((r) =>
    diasEntre(r.data, hoje) < Number(filtros.periodo)
    && (!filtros.categoria || r.categoria === filtros.categoria)
    && (!filtros.nivel || r.nivel === Number(filtros.nivel))
    && (!filtros.bairro || r.bairro === filtros.bairro));
}

export function filtrar(relatos, filtros, hoje) {
  const aceitos = SITUACOES[filtros.situacao].status;
  return filtrarRecorte(relatos, filtros, hoje).filter((r) => aceitos.includes(r.status));
}

/** Mediana de uma lista de números; null se estiver vazia. */
export function mediana(valores) {
  if (valores.length === 0) return null;
  const ordem = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordem.length / 2);
  return ordem.length % 2 ? ordem[meio] : (ordem[meio - 1] + ordem[meio]) / 2;
}

/** Resolvidos do recorte, do conserto mais recente para o mais antigo, com o prazo e o resumo. */
export function resolvidos(recorte, hoje) {
  const validados = recorte.filter((r) => SITUACOES.validados.status.includes(r.status));
  const lista = validados
    .filter((r) => r.status === 'resolvido')
    .map((r) => ({ ...r, dias: diasEntre(r.data, r.resolvido_em) }))
    .sort((a, b) => b.resolvido_em.localeCompare(a.resolvido_em) || b.data.localeCompare(a.data));
  const resumir = (campo, valor) => {
    const dele = lista.filter((r) => r[campo] === valor);
    const total = validados.filter((r) => r[campo] === valor).length;
    return { id: valor, resolvidos: dele.length, validados: total, medianaDias: mediana(dele.map((r) => r.dias)) };
  };
  return {
    lista,
    validados: validados.length,
    ultimos30: lista.filter((r) => diasEntre(r.resolvido_em, hoje) < 30).length,
    medianaDias: mediana(lista.map((r) => r.dias)),
    porCategoria: CATEGORIAS.map((c) => resumir('categoria', c.id)),
    porNivel: Object.keys(NIVEIS).map((n) => resumir('nivel', Number(n))),
  };
}

export function indicadores(recorte) {
  const validados = recorte.filter((r) => SITUACOES.validados.status.includes(r.status));
  const abertos = validados.filter((r) => r.status !== 'resolvido');
  const resolvidos = validados.filter((r) => r.status === 'resolvido');
  return {
    recebidos: recorte.length,
    validados: validados.length,
    porIA: validados.filter((r) => r.validado_por === 'ia').length,
    abertos: abertos.length,
    urgentes: abertos.filter((r) => r.nivel === 3).length,
    resolvidos: resolvidos.length,
    medianaDias: mediana(resolvidos.map((r) => diasEntre(r.data, r.resolvido_em))),
  };
}

export function porMes(relatos, chuvaMensal, periodo, hoje) {
  return chuvaMensal
    .filter((m) => diasEntre(`${m.mes}-${String(m.dias).padStart(2, '0')}`, hoje) < Number(periodo))
    .map((m) => {
      const doMes = relatos.filter((r) => r.data.startsWith(m.mes));
      const contagem = Object.fromEntries(CATEGORIAS.map((c) => [c.id, doMes.filter((r) => r.categoria === c.id).length]));
      return { ...m, ...contagem, total: doMes.length };
    });
}

export function porBairro(relatos, bairros) {
  return bairros
    .map(({ nome }) => {
      const dele = relatos.filter((r) => r.bairro === nome);
      return { bairro: nome, total: dele.length, urgentes: dele.filter((r) => r.nivel === 3).length };
    })
    .sort((a, b) => b.total - a.total || a.bairro.localeCompare(b.bairro));
}

/** Fila de atendimento: mais graves primeiro e, no empate, os mais antigos. */
export function fila(relatos, hoje) {
  return relatos
    .filter((r) => SITUACOES.abertos.status.includes(r.status))
    .map((r) => ({ ...r, dias: diasEntre(r.data, hoje) }))
    .sort((a, b) => b.nivel - a.nivel || b.dias - a.dias);
}

/** Reta de mínimos quadrados y = a + b·x */
export function regressao(pontos) {
  const n = pontos.length;
  const mx = pontos.reduce((s, p) => s + p.x, 0) / n;
  const my = pontos.reduce((s, p) => s + p.y, 0) / n;
  const sxy = pontos.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0);
  const sxx = pontos.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  const syy = pontos.reduce((s, p) => s + (p.y - my) ** 2, 0);
  const b = sxx ? sxy / sxx : 0;
  return { a: my - b * mx, b, r2: sxx && syy ? sxy ** 2 / (sxx * syy) : 0 };
}

const diasNoMes = (mes) => new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0)).getUTCDate();

/**
 * Previsão simples de buracos: uma reta chuva × buracos da cidade (meses completos),
 * repartida entre os bairros pela fatia de cada um no histórico.
 */
export function prever(base) {
  const buracos = base.relatos.filter((r) => r.categoria === 'buraco' && r.status !== 'rejeitado');
  const completos = base.chuva_mensal.filter((m) => m.dias === diasNoMes(m.mes));
  const modelo = regressao(completos.map((m) => ({
    x: m.chuva_mm,
    y: buracos.filter((r) => r.data.startsWith(m.mes)).length,
  })));
  const total = Math.max(0, modelo.a + modelo.b * base.previsao_chuva.chuva_mm);
  const bairros = porBairro(buracos, base.bairros).map(({ bairro, total: historico }) => ({
    bairro,
    historico,
    esperado: buracos.length ? (total * historico) / buracos.length : 0,
  }));
  const maior = Math.max(...bairros.map((b) => b.esperado), 0);
  return {
    ...modelo,
    total,
    mes: base.previsao_chuva.mes,
    chuva: base.previsao_chuva.chuva_mm,
    bairros: bairros.map((b) => ({
      ...b,
      risco: b.esperado >= maior * 0.7 ? 'alto' : b.esperado >= maior * 0.45 ? 'medio' : 'baixo',
    })),
  };
}

const media = (lista) => lista.reduce((s, v) => s + v, 0) / (lista.length || 1);

/** Três frases calculadas da base inteira (não seguem os filtros). */
export function insights(base) {
  const validos = base.relatos.filter((r) => r.status !== 'rejeitado');
  const completos = base.chuva_mensal.filter((m) => m.dias === diasNoMes(m.mes));
  const contar = (m, categoria) => validos.filter((r) => r.categoria === categoria && r.data.startsWith(m.mes)).length;

  const comparar = (grupoA, grupoB, categoria) => {
    const a = media(grupoA.map((m) => contar(m, categoria)));
    const b = media(grupoB.map((m) => contar(m, categoria)));
    return b ? Math.round((a / b - 1) * 100) : 0;
  };
  const porChuva = [...completos].sort((a, b) => b.chuva_mm - a.chuva_mm);
  const altaBuraco = comparar(porChuva.slice(0, 4), porChuva.slice(-4), 'buraco');

  const seca = completos.filter((m) => ['06', '07', '08', '09'].includes(m.mes.slice(5)));
  const resto = completos.filter((m) => !seca.includes(m));
  const altaSeca = comparar(seca, resto, 'desmatamento');

  const urgentes = fila(base.relatos, base.gerado_para).filter((r) => r.nivel === 3);
  const topo = porBairro(urgentes, base.bairros).slice(0, 2);

  return [
    {
      titulo: 'Chuva abre buraco',
      texto: `Nos 4 meses mais chuvosos, a média de relatos de buraco foi ${altaBuraco}% maior que nos 4 meses mais secos.`,
      acao: 'Reforçar a equipe de tapa-buraco entre dezembro e março.',
    },
    {
      titulo: 'Seca traz queimada',
      texto: `De junho a setembro, os relatos de desmatamento e queimada ficaram ${altaSeca}% acima da média dos outros meses.`,
      acao: 'Concentrar as rondas ambientais no período seco.',
    },
    {
      titulo: 'Onde agir primeiro',
      texto: `${topo.map((t) => `${t.bairro} (${t.total})`).join(' e ')} lideram os ${urgentes.length} relatos urgentes ainda em aberto.`,
      acao: 'Começar a próxima rota de atendimento por esses bairros.',
    },
  ];
}
