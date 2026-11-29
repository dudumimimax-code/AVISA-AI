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

// Fluxo do relato: aguardando vizinhos -> em aberto (validado, a prefeitura ainda não resolveu) -> resolvido.
// Os recusados pela IA não entram aqui: ficam na aba "Recusados pela IA".
export const SITUACOES = {
  abertos: { rotulo: 'Em aberto', status: ['confirmado', 'em_atendimento'] },
  aguardando: { rotulo: 'Aguardando vizinhos', status: ['aguardando'] },
  resolvidos: { rotulo: 'Resolvidos', status: ['resolvido'] },
};

// Validado = aceito pela IA ou pelos vizinhos (em aberto + resolvido). Usado nos indicadores.
const VALIDADOS = [...SITUACOES.abertos.status, ...SITUACOES.resolvidos.status];

export const PERIODOS = { 30: 'Últimos 30 dias', 90: 'Últimos 90 dias', 365: 'Últimos 12 meses' };

export const FILTROS_INICIAIS = { periodo: '365', categorias: [], niveis: [], bairro: '', situacao: 'abertos' };

const DIA = 86400000;
export const diasEntre = (de, ate) => Math.round((Date.parse(ate) - Date.parse(de)) / DIA);

/** Filtra tudo menos a situação (usado nos indicadores, que comparam situações). */
export function filtrarRecorte(relatos, filtros, hoje) {
  return relatos.filter((r) =>
    diasEntre(r.data, hoje) < Number(filtros.periodo)
    && (!filtros.categorias.length || filtros.categorias.includes(r.categoria))
    && (!filtros.niveis.length || filtros.niveis.includes(r.nivel))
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

/** Resumo do que já foi resolvido no recorte: total, prazos e divisão por categoria e nível. */
export function resolvidos(recorte, hoje) {
  const validados = recorte.filter((r) => VALIDADOS.includes(r.status));
  const lista = validados
    .filter((r) => r.status === 'resolvido')
    .map((r) => ({ ...r, dias: diasEntre(r.data, r.resolvido_em) }));
  const resumir = (campo, valor) => {
    const dele = lista.filter((r) => r[campo] === valor);
    const total = validados.filter((r) => r[campo] === valor).length;
    return { id: valor, resolvidos: dele.length, validados: total, medianaDias: mediana(dele.map((r) => r.dias)) };
  };
  return {
    total: lista.length,
    validados: validados.length,
    ultimos30: lista.filter((r) => diasEntre(r.resolvido_em, hoje) < 30).length,
    medianaDias: mediana(lista.map((r) => r.dias)),
    porCategoria: CATEGORIAS.map((c) => resumir('categoria', c.id)),
    porNivel: Object.keys(NIVEIS).map((n) => resumir('nivel', Number(n))),
  };
}

export function indicadores(recorte) {
  const validados = recorte.filter((r) => VALIDADOS.includes(r.status));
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

/**
 * Série mensal para o gráfico de evolução: relatos recebidos (sem os recusados) por categoria e a chuva do mês.
 * Recebe a lista já filtrada por categoria, nível e bairro; o período é a série inteira.
 */
export function porMes(relatos, chuvaMensal) {
  return chuvaMensal.map((m) => {
    const doMes = relatos.filter((r) => r.data.startsWith(m.mes) && r.status !== 'rejeitado');
    return {
      mes: m.mes,
      chuva: m.chuva_mm,
      parcial: m.dias !== diasNoMes(m.mes),
      total: doMes.length,
      porCategoria: Object.fromEntries(CATEGORIAS.map((c) => [c.id, doMes.filter((r) => r.categoria === c.id).length])),
    };
  });
}

/**
 * Entradas × saídas por mês: relatos validados que chegaram, relatos resolvidos no mês e o estoque
 * em aberto no fim do mês (ou hoje, no mês em andamento). Mostra se a fila cresce ou diminui.
 */
export function fluxoMensal(relatos, chuvaMensal, hoje) {
  const validados = relatos.filter((r) => VALIDADOS.includes(r.status));
  return chuvaMensal.map((m) => {
    const fim = m.dias === diasNoMes(m.mes) ? `${m.mes}-${String(m.dias).padStart(2, '0')}` : hoje;
    return {
      mes: m.mes,
      parcial: m.dias !== diasNoMes(m.mes),
      entradas: validados.filter((r) => r.data.startsWith(m.mes)).length,
      saidas: validados.filter((r) => r.resolvido_em?.startsWith(m.mes)).length,
      estoque: validados.filter((r) => r.data <= fim && !(r.resolvido_em && r.resolvido_em <= fim)).length,
    };
  });
}

/**
 * Funil do relato no recorte: o que chegou, o que a IA barrou, o que foi validado (pela IA ou pelos
 * vizinhos), o que ainda espera os vizinhos e o que já foi resolvido.
 */
export function funil(recorte) {
  const validados = recorte.filter((r) => VALIDADOS.includes(r.status));
  return {
    recebidos: recorte.length,
    barrados: recorte.filter((r) => r.status === 'rejeitado').length,
    aguardando: recorte.filter((r) => r.status === 'aguardando').length,
    validados: validados.length,
    porIA: validados.filter((r) => r.validado_por === 'ia').length,
    porVizinhos: validados.filter((r) => r.validado_por === 'vizinhos').length,
    resolvidos: validados.filter((r) => r.status === 'resolvido').length,
  };
}

/** Relatos por categoria e gravidade (para o gráfico de barras empilhadas). */
export function porCategoriaNivel(relatos) {
  return CATEGORIAS.map((c) => ({
    ...c,
    niveis: [1, 2, 3].map((n) => relatos.filter((r) => r.categoria === c.id && r.nivel === n).length),
  }));
}

/**
 * Tendência de cada indicador: hoje (ou os últimos `dias` dias) contra `dias` dias atrás, com os mesmos filtros
 * (menos o período). `variacao` é em % (ou em pontos percentuais quando `unidade` é 'pp'); null sem base de comparação.
 * - recebidos, taxa da IA e prazo: comparam as duas janelas de `dias` dias;
 * - em aberto e urgentes: comparam o estoque de hoje com o de `dias` dias atrás.
 */
export function tendencia(relatos, filtros, hoje, dias = 30) {
  const lista = filtrarRecorte(relatos, { ...filtros, periodo: '100000' }, hoje);
  const antes = new Date(Date.parse(hoje) - dias * DIA).toISOString().slice(0, 10);
  const naJanela = (data, ate) => { const d = diasEntre(data, ate); return d >= 0 && d < dias; };

  const recebidos = (ate) => lista.filter((r) => naJanela(r.data, ate));
  const taxaIA = (doPeriodo) => {
    const validados = doPeriodo.filter((r) => VALIDADOS.includes(r.status));
    return validados.length ? (validados.filter((r) => r.validado_por === 'ia').length / validados.length) * 100 : null;
  };
  // Em aberto numa data: validado, já recebido e ainda não resolvido naquele dia.
  const emAberto = (ate) => lista.filter((r) => VALIDADOS.includes(r.status) && r.data <= ate && !(r.resolvido_em && r.resolvido_em <= ate));
  const prazo = (ate) => mediana(lista.filter((r) => r.resolvido_em && naJanela(r.resolvido_em, ate)).map((r) => diasEntre(r.data, r.resolvido_em)));

  const comparar = (atual, anterior) => ({
    atual, anterior, variacao: anterior && atual != null ? Math.round((atual / anterior - 1) * 100) : null,
  });
  const pontos = (atual, anterior) => ({
    atual, anterior, unidade: 'pp', variacao: atual == null || anterior == null ? null : Math.round(atual - anterior),
  });
  const urgentes = (ate) => emAberto(ate).filter((r) => r.nivel === 3).length;
  return {
    dias,
    recebidos: comparar(recebidos(hoje).length, recebidos(antes).length),
    taxaIA: pontos(taxaIA(recebidos(hoje)), taxaIA(recebidos(antes))),
    abertos: comparar(emAberto(hoje).length, emAberto(antes).length),
    urgentes: comparar(urgentes(hoje), urgentes(antes)),
    prazo: comparar(prazo(hoje), prazo(antes)),
  };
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

const media = (lista) => lista.reduce((s, v) => s + v, 0) / (lista.length || 1);
const MESES_SECOS = ['06', '07', '08', '09'];
const ehSeco = (mes) => MESES_SECOS.includes(mes.slice(5));

/**
 * O que puxa cada categoria no modelo:
 * - chuva: reta chuva do mês × relatos (buraco e esgoto pioram com chuva forte);
 * - epoca: média dos meses da mesma época, seca (jun a set) ou chuvosa (queimada cresce na seca);
 * - recente: média dos 3 últimos meses completos (descarte não depende do clima).
 */
export const MOTIVOS = {
  buraco: { tipo: 'chuva', texto: 'chuva prevista' },
  esgoto: { tipo: 'chuva', texto: 'chuva prevista' },
  desmatamento: { tipo: 'epoca', texto: 'época do ano' },
  descarte_irregular: { tipo: 'recente', texto: 'média dos últimos 3 meses' },
};

// Mês com pelo menos esta chuva (mm) conta como chuvoso nos alertas.
export const MES_CHUVOSO_MM = 150;
// Relatos esperados no bairro, numa categoria, para ela gerar alerta.
const MINIMO_ALERTA = 0.4;

/**
 * O que pode acontecer no bairro, além do relato em si: o problema somado ao clima do mês.
 * Ex.: muito buraco + chuva = via interditada; esgoto + chuva = alagamento.
 */
const CONSEQUENCIA = {
  buraco: (c) => (c.chuvoso ? 'Buracos com chuva: risco de via interditada e trânsito' : 'Buracos podem crescer e travar o trânsito'),
  esgoto: (c) => (c.chuvoso ? 'Esgoto e córrego com chuva: risco de alagamento' : 'Esgoto a céu aberto perto de casas e córregos'),
  descarte_irregular: (c) => (c.chuvoso ? 'Lixo na rua com chuva: bocas de lobo entupidas e alagamento' : 'Lixo acumulado: risco de foco de dengue e ratos'),
  desmatamento: (c) => (c.seco ? 'Seca: risco alto de queimada na mata' : 'Mata desprotegida: risco de erosão com a chuva'),
};

export function alertas(porCategoria, clima) {
  return porCategoria
    .filter((c) => c.esperado >= MINIMO_ALERTA)
    .sort((a, b) => b.esperado - a.esperado)
    .slice(0, 2)
    .map((c) => ({ categoria: c.id, texto: CONSEQUENCIA[c.id](clima) }));
}

/**
 * Previsão de onde os problemas vão surgir no próximo mês.
 * Calcula o total da cidade por categoria (ver MOTIVOS) e reparte entre os bairros
 * pela fatia de cada um no histórico daquela categoria. Usa só meses completos.
 */
export function prever(base) {
  const validos = base.relatos.filter((r) => r.status !== 'rejeitado');
  const completos = base.chuva_mensal.filter((m) => m.dias === diasNoMes(m.mes));
  const { mes, chuva_mm: chuva } = base.previsao_chuva;

  const categorias = CATEGORIAS.map((c) => {
    const dela = validos.filter((r) => r.categoria === c.id);
    const serie = completos.map((m) => ({ ...m, n: dela.filter((r) => r.data.startsWith(m.mes)).length }));
    const motivo = MOTIVOS[c.id];
    let total;
    let r2 = null;
    if (motivo.tipo === 'chuva') {
      const reta = regressao(serie.map((m) => ({ x: m.chuva_mm, y: m.n })));
      total = reta.a + reta.b * chuva;
      r2 = reta.r2;
    } else if (motivo.tipo === 'epoca') {
      total = media(serie.filter((m) => ehSeco(m.mes) === ehSeco(mes)).map((m) => m.n));
    } else {
      total = media(serie.slice(-3).map((m) => m.n));
    }
    total = Math.max(0, total);
    const fatia = Object.fromEntries(base.bairros.map((b) => [
      b.nome,
      dela.length ? dela.filter((r) => r.bairro === b.nome).length / dela.length : 0,
    ]));
    return { id: c.id, rotulo: c.rotulo, cor: c.cor, motivo: motivo.texto, total, r2, fatia };
  });

  const bairros = base.bairros.map((b) => {
    const porCategoria = categorias.map((c) => ({ id: c.id, esperado: c.total * c.fatia[b.nome] }));
    const principal = porCategoria.reduce((a, c) => (c.esperado > a.esperado ? c : a));
    return {
      bairro: b.nome,
      lat: b.lat,
      lon: b.lon,
      esperado: porCategoria.reduce((s, c) => s + c.esperado, 0),
      principal: principal.id,
      porCategoria,
    };
  });
  const maior = Math.max(...bairros.map((b) => b.esperado), 0);
  const nivel = (v) => (v >= maior * 0.7 ? 'alto' : v >= maior * 0.45 ? 'medio' : 'baixo');
  const clima = { chuvoso: chuva >= MES_CHUVOSO_MM, seco: ehSeco(mes) };

  return {
    mes,
    chuva,
    clima,
    total: categorias.reduce((s, c) => s + c.total, 0),
    categorias: categorias.map(({ fatia, ...c }) => c),
    bairros: bairros
      .map((b) => ({ ...b, risco: nivel(b.esperado), alertas: alertas(b.porCategoria, clima) }))
      .sort((a, b) => b.esperado - a.esperado || a.bairro.localeCompare(b.bairro)),
  };
}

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
