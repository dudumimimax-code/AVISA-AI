// Resumo do dia: o painel junta os fatos já calculados num pedido para o LLM, que escreve a manchete e 3 pontos.
// Sem React e sem DOM, para poder testar com `npm test`. O texto automático (resumoAutomatico) é o plano B.
import { fila, fluxoMensal, funil, indicadores, tendencia } from './analise.js';
import { MATRIZ, economia } from './preditivo.js';

const pct = (v) => `${Math.round(v * 100)}%`;
const comSinal = (v) => (v == null ? 'sem base de comparação' : `${v > 0 ? '+' : ''}${v}%`);
const sentido = (v) => (v?.variacao == null ? 'sem base de comparação' : v.variacao > 0 ? 'subiu' : v.variacao < 0 ? 'caiu' : 'estável');
// Direção e o que ela significa para a gestão, numa frase só (ex.: "subiu: piorou").
const comLeitura = (v, seSubir, seCair) => {
  const s = sentido(v);
  if (s === 'subiu') return `subiu: ${seSubir}`;
  if (s === 'caiu') return `caiu: ${seCair}`;
  return s;
};
const reaisMil = (v) => `R$ ${Math.round(v / 1000).toLocaleString('pt-BR')} mil`;
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const nomeMes = (mes) => `${MESES[Number(mes.slice(5)) - 1]}/${mes.slice(2, 4)}`;

/**
 * Fatos da cidade inteira (não seguem os filtros), no formato que o LLM recebe.
 * Todos os números já vêm prontos: o LLM não deve fazer contas (o guarda-corpo do servidor confere).
 */
export function montarFatos({ todos, base, hoje, riscos, custos, previsao, frases }) {
  const filtros = { periodo: '365', categorias: [], niveis: [], bairro: '', situacao: 'abertos' };
  const recorte = todos.filter((r) => Date.parse(hoje) - Date.parse(r.data) < 365 * 86400000);
  const kpi = indicadores(recorte);
  const t = tendencia(todos, filtros, hoje);
  const abertos = fila(todos, hoje).filter((r) => riscos.has(r.id));
  const a = (r) => riscos.get(r.id);
  const custo = abertos.reduce((s, r) => s + economia(r.categoria, a(r).f180, custos), 0);
  const conta = (c) => abertos.filter((r) => a(r).classe === c).length;

  // Bairros com mais risco somado na fila (onde agir).
  const porBairro = new Map();
  for (const r of abertos) {
    const b = porBairro.get(r.bairro) || { bairro: r.bairro, relatos_em_aberto: 0, risco_alto: 0, soma: 0 };
    b.relatos_em_aberto += 1;
    b.risco_alto += a(r).classe === 'alto' ? 1 : 0;
    b.soma += a(r).f180;
    porBairro.set(r.bairro, b);
  }
  const bairros = [...porBairro.values()].sort((x, y) => y.soma - x.soma).slice(0, 3).map(({ soma, ...b }) => b);

  const fluxo = fluxoMensal(todos, base.chuva_mensal, hoje);
  const ultimo = [...fluxo].reverse().find((m) => !m.parcial);
  const f = funil(recorte);

  return {
    tipo: 'resumo_do_dia',
    data: hoje,
    aviso: 'dados fictícios de demonstração',
    indicadores: {
      relatos_recebidos_12_meses: kpi.recebidos,
      validados_pct: kpi.recebidos ? pct(kpi.validados / kpi.recebidos) : null,
      validados_direto_pela_ia_pct: kpi.validados ? pct(kpi.porIA / kpi.validados) : null,
      em_aberto: kpi.abertos,
      urgentes_em_aberto: kpi.urgentes,
      dias_medianos_ate_resolver: kpi.medianaDias == null ? null : Math.round(kpi.medianaDias),
    },
    // A tendência vai escrita em palavras ("subiu", "caiu", "estável"), para o LLM não inverter a direção.
    ultimos_30_dias: {
      recebidos: { agora: t.recebidos.atual, antes: t.recebidos.anterior, variacao: comSinal(t.recebidos.variacao), tendencia: sentido(t.recebidos) },
      em_aberto: { hoje: t.abertos.atual, ha_30_dias: t.abertos.anterior, variacao: comSinal(t.abertos.variacao), tendencia: comLeitura(t.abertos, 'piorou', 'melhorou') },
      urgentes_em_aberto: { hoje: t.urgentes.atual, ha_30_dias: t.urgentes.anterior, tendencia: comLeitura(t.urgentes, 'piorou', 'melhorou') },
      dias_medianos_ate_resolver: {
        agora: t.prazo.atual == null ? null : Math.round(t.prazo.atual),
        antes: t.prazo.anterior == null ? null : Math.round(t.prazo.anterior),
        tendencia: comLeitura(t.prazo, 'piorou, está mais demorado', 'melhorou, está mais rápido'),
      },
    },
    fila: {
      relatos_em_aberto: abertos.length,
      risco_alto_de_piorar_em_6_meses: conta('alto'),
      risco_medio: conta('medio'),
      risco_baixo: conta('baixo'),
      chance_media_de_piorar_em_6_meses: abertos.length ? pct(abertos.reduce((s, r) => s + a(r).f180, 0) / abertos.length) : null,
      agir_ja: abertos.filter((r) => a(r).f180 >= MATRIZ.risco && r.dias >= MATRIZ.dias).length,
      antecipar_risco_alto_e_recentes: abertos.filter((r) => a(r).f180 >= MATRIZ.risco && r.dias < MATRIZ.dias).length,
      custo_evitado_se_atender_agora: reaisMil(custo),
      bairros_com_mais_risco: bairros,
    },
    fila_no_ultimo_mes_completo: ultimo && {
      mes: nomeMes(ultimo.mes),
      entraram: ultimo.entradas,
      foram_resolvidos: ultimo.saidas,
      em_aberto_no_fim_do_mes: ultimo.estoque,
    },
    funil_12_meses: {
      recebidos: f.recebidos,
      barrados_pela_ia: f.barrados,
      validados_pela_ia: f.porIA,
      confirmados_pelos_vizinhos: f.porVizinhos,
      resolvidos: f.resolvidos,
    },
    proximo_mes: {
      mes: nomeMes(previsao.mes),
      chuva_prevista_mm: previsao.chuva,
      relatos_esperados: Math.round(previsao.total),
      bairros_risco_alto: previsao.bairros.filter((b) => b.risco === 'alto').map((b) => b.bairro),
      alertas: previsao.bairros.flatMap((b) => b.alertas.map((x) => `${b.bairro}: ${x.texto}`)).slice(0, 3),
    },
    leituras_automaticas: frases.map((x) => `${x.titulo}: ${x.texto}`),
  };
}

/** Plano B, sem LLM: manchete montada com os fatos e os 3 insights automáticos. */
export function resumoAutomatico(fatos, frases) {
  const { fila: q } = fatos;
  const onde = q.bairros_com_mais_risco[0];
  return {
    origem: 'automatico',
    manchete: `${q.relatos_em_aberto} relatos em aberto, ${q.risco_alto_de_piorar_em_6_meses} com risco alto de piorar em 6 meses`
      + `${onde ? `; ${onde.bairro} concentra o maior risco` : ''}. Atender agora evita cerca de ${q.custo_evitado_se_atender_agora}.`,
    pontos: frases.map((x) => ({ titulo: x.titulo, texto: x.texto, acao: x.acao })),
  };
}

