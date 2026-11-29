// Página 1 · Visão geral: o que aconteceu. Indicadores, evolução, categorias, bairros, resolvidos e insights.
import { pct } from '../formato.js';
import { Bairros } from '../Graficos.jsx';
import { CategoriaGravidade, EvolucaoMensal, FluxoMensal } from '../GraficosChart.jsx';
import { Funil } from '../Negocio.jsx';
import ResumoDoDia from '../ResumoDoDia.jsx';
import Resolvidos from '../Resolvidos.jsx';

const numero = (n) => (n == null ? '—' : n.toLocaleString('pt-BR'));

/** 'boa', 'ruim' ou '' (neutra: sem direção definida, sem mudança ou sem base de comparação). */
function sentido(v, bom) {
  if (!bom || v?.variacao == null || v.variacao === 0) return '';
  return (bom === 'subir' ? v.variacao > 0 : v.variacao < 0) ? 'boa' : 'ruim';
}

/**
 * Mini comparativo com 30 dias atrás, em duas linhas curtas que não quebram:
 * "▲ 18% em 30 dias" e, embaixo, "antes → agora" (`de`).
 */
function Variacao({ v, estado, de }) {
  if (v?.variacao == null) return <small title="Sem base para comparar com 30 dias atrás">Sem comparação</small>;
  const sinal = v.variacao > 0 ? '▲' : v.variacao < 0 ? '▼' : '■';
  const quanto = v.unidade === 'pp' ? `${Math.abs(v.variacao)} p.p.` : `${Math.abs(v.variacao)}%`;
  return (
    <>
      <small className={`variacao${estado ? ` variacao--${estado}` : ''}`} title={`${quanto} em relação a 30 dias atrás`}>
        <span aria-hidden="true">{sinal}</span> {quanto} em 30 dias
      </small>
      <small className="variacao__de">{de}</small>
    </>
  );
}

const inteiro = (n) => Math.round(n).toLocaleString('pt-BR');

/**
 * Card do topo. Cada linha é curta e não quebra (se não couber, termina em "…" e o texto inteiro aparece ao passar o mouse).
 * A faixa lateral e o texto da tendência usam a mesma cor: verde melhorou, vermelho piorou.
 * Com `alerta` (urgentes nível III em aberto), o card inteiro fica vermelho, qualquer que seja a tendência.
 */
function Indicador({ rotulo, valor, detalhe, alerta, v, bom, de }) {
  const estado = alerta ? 'ruim' : sentido(v, bom);
  return (
    <div className={`indicador${estado ? ` indicador--${estado}` : ''}${alerta ? ' indicador--alerta' : ''}`}>
      <span title={rotulo}>{rotulo}</span>
      <strong>{valor}</strong>
      {detalhe && <small title={detalhe}>{detalhe}</small>}
      <Variacao v={v} estado={estado} de={de} />
    </div>
  );
}

export default function VisaoGeral({
  kpi, tendencia, serie, fluxo, funil, economia, fatos, grupos, bairros, bairroSelecionado, aoEscolherBairro, resolvidos, frases, aoIrPrioridades,
}) {
  const t = tendencia;
  return (
    <>
      <div className="indicadores indicadores--5">
        <Indicador
          rotulo="Relatos recebidos"
          valor={numero(kpi.recebidos)}
          detalhe={`${kpi.validados} validados (${pct(kpi.validados, kpi.recebidos)})`}
          v={t.recebidos}
          de={`${t.recebidos.anterior} → ${t.recebidos.atual} relatos`}
        />
        <Indicador
          rotulo="Validados pela IA"
          valor={pct(kpi.porIA, kpi.validados)}
          detalhe={`${kpi.porIA} sem vizinhos`}
          v={t.taxaIA}
          bom="subir"
          de={t.taxaIA.variacao == null ? '' : `${inteiro(t.taxaIA.anterior)}% → ${inteiro(t.taxaIA.atual)}%`}
        />
        <Indicador
          rotulo="Em aberto"
          valor={numero(kpi.abertos)}
          detalhe={`${kpi.resolvidos} já resolvidos`}
          v={t.abertos}
          bom="descer"
          de={`${t.abertos.anterior} → ${t.abertos.atual} em aberto`}
        />
        <Indicador
          rotulo="Urgentes em aberto"
          valor={numero(kpi.urgentes)}
          detalhe="Nível III pendente"
          alerta={kpi.urgentes > 0}
          v={t.urgentes}
          bom="descer"
          de={`${t.urgentes.anterior} → ${t.urgentes.atual} urgentes`}
        />
        <Indicador
          rotulo="Tempo até resolver"
          valor={kpi.medianaDias == null ? '—' : `${numero(Math.round(kpi.medianaDias))} dias`}
          detalhe="Mediana do período"
          v={t.prazo}
          bom="descer"
          de={t.prazo.variacao == null ? '' : `${inteiro(t.prazo.anterior)} → ${inteiro(t.prazo.atual)} dias`}
        />
      </div>

      {/* Resumo do dia: o que o gestor precisa saber antes de olhar os gráficos (escrito pelo LLM). */}
      <ResumoDoDia fatos={fatos} frases={frases} economia={economia} aoIrPrioridades={aoIrPrioridades} />

      <section className="cartao">
        <div className="cartao__topo">
          <div>
            <h2>Evolução mensal: relatos e chuva</h2>
            <p className="sub">Relatos recebidos por mês e categoria (sem os recusados), com a chuva do mês. Segue os filtros, menos o período. * mês em andamento.</p>
          </div>
        </div>
        <EvolucaoMensal serie={serie} />
      </section>

      {/* Logo abaixo da evolução, com os mesmos meses: dá para ler os dois gráficos juntos. */}
      <section className="cartao">
        <div className="cartao__topo">
          <div>
            <h2>A fila está crescendo?</h2>
            <p className="sub">Entradas (relatos validados) × saídas (resolvidos) por mês e o total em aberto no fim de cada mês. Segue os filtros, menos o período.</p>
          </div>
        </div>
        <FluxoMensal fluxo={fluxo} />
      </section>

      <div className="grade-duas">
        <section className="cartao">
          <div className="cartao__topo">
            <div>
              <h2>Do relato à solução</h2>
              <p className="sub">Onde cada relato do período está. A IA barra o que não é problema real; os vizinhos confirmam o que ficou em dúvida.</p>
            </div>
          </div>
          <Funil f={funil} />
        </section>

        <section className="cartao">
          <div className="cartao__topo">
            <div>
              <h2>Categorias e gravidade</h2>
              <p className="sub">Relatos no período, por categoria e nível dado pela IA.</p>
            </div>
          </div>
          <CategoriaGravidade grupos={grupos} />
        </section>
      </div>

      <Bairros dados={bairros} selecionado={bairroSelecionado} aoEscolher={aoEscolherBairro} />

      <Resolvidos dados={resolvidos} />
    </>
  );
}
