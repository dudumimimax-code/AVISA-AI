// Página 1 · Visão geral: o que aconteceu. Indicadores, evolução, categorias, bairros, resolvidos e insights.
import { pct } from '../formato.js';
import { Bairros } from '../Graficos.jsx';
import { CategoriaGravidade, EvolucaoMensal, FluxoMensal } from '../GraficosChart.jsx';
import { Funil, reais } from '../Negocio.jsx';
import Resolvidos from '../Resolvidos.jsx';

const numero = (n) => (n == null ? '—' : n.toLocaleString('pt-BR'));

/**
 * Mini comparativo com 30 dias atrás.
 * `bom`: 'subir' pinta de verde quando cresce, 'descer' pinta de verde quando cai; sem ele, fica neutro
 * (ex.: mais relatos pode ser só mais gente usando o app).
 * `contexto`: o texto entre parênteses, com os dois valores comparados.
 */
/** 'boa', 'ruim' ou '' (neutra: sem direção definida, sem mudança ou sem base de comparação). */
function sentido(v, bom) {
  if (!bom || v?.variacao == null || v.variacao === 0) return '';
  return (bom === 'subir' ? v.variacao > 0 : v.variacao < 0) ? 'boa' : 'ruim';
}

function Variacao({ v, estado, contexto }) {
  if (v?.variacao == null) return <small>Sem base para comparar com 30 dias atrás</small>;
  const sinal = v.variacao > 0 ? '▲' : v.variacao < 0 ? '▼' : '■';
  const quanto = v.unidade === 'pp' ? `${Math.abs(v.variacao)} p.p.` : `${Math.abs(v.variacao)}%`;
  return (
    <small className={`variacao${estado ? ` variacao--${estado}` : ''}`}>
      <span aria-hidden="true">{sinal}</span> {quanto} {contexto}
    </small>
  );
}

const inteiro = (n) => Math.round(n).toLocaleString('pt-BR');

/**
 * Card do topo. A faixa lateral e o texto da tendência usam a mesma cor: verde melhorou, vermelho piorou.
 * Com `alerta` (urgentes nível III em aberto), o card inteiro fica vermelho, qualquer que seja a tendência.
 */
function Indicador({ rotulo, valor, detalhe, alerta, v, bom, contexto }) {
  const estado = alerta ? 'ruim' : sentido(v, bom);
  return (
    <div className={`indicador${estado ? ` indicador--${estado}` : ''}${alerta ? ' indicador--alerta' : ''}`}>
      <span>{rotulo}</span>
      <strong>{valor}</strong>
      {detalhe && <small>{detalhe}</small>}
      <Variacao v={v} estado={estado} contexto={contexto} />
    </div>
  );
}

export default function VisaoGeral({
  kpi, tendencia, serie, fluxo, funil, economia, grupos, bairros, bairroSelecionado, aoEscolherBairro, resolvidos, frases, aoIrPrioridades,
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
          contexto={`nos últimos 30 dias (${t.recebidos.atual} contra ${t.recebidos.anterior})`}
        />
        <Indicador
          rotulo="Validados pela IA"
          valor={pct(kpi.porIA, kpi.validados)}
          detalhe={`${kpi.porIA} sem precisar dos vizinhos`}
          v={t.taxaIA}
          bom="subir"
          contexto={t.taxaIA.variacao == null ? '' : `nos últimos 30 dias (${inteiro(t.taxaIA.atual)}% contra ${inteiro(t.taxaIA.anterior)}%)`}
        />
        <Indicador
          rotulo="Em aberto"
          valor={numero(kpi.abertos)}
          detalhe={`${kpi.resolvidos} já resolvidos`}
          v={t.abertos}
          bom="descer"
          contexto={`desde 30 dias atrás (${t.abertos.anterior} → ${t.abertos.atual})`}
        />
        <Indicador
          rotulo="Urgentes em aberto"
          valor={numero(kpi.urgentes)}
          detalhe="Nível III sem solução"
          alerta={kpi.urgentes > 0}
          v={t.urgentes}
          bom="descer"
          contexto={`desde 30 dias atrás (${t.urgentes.anterior} → ${t.urgentes.atual})`}
        />
        <Indicador
          rotulo="Tempo até resolver"
          valor={kpi.medianaDias == null ? '—' : `${numero(Math.round(kpi.medianaDias))} dias`}
          detalhe="Mediana dos resolvidos no período"
          v={t.prazo}
          bom="descer"
          contexto={t.prazo.variacao == null ? '' : `nos últimos 30 dias (${inteiro(t.prazo.atual)} contra ${inteiro(t.prazo.anterior)} dias)`}
        />
      </div>

      {/* Resumo do dia: o que o gestor precisa saber antes de olhar os gráficos. */}
      <section className="cartao">
        <div className="cartao__topo">
          <div>
            <h2>Resumo do dia</h2>
            <p className="sub">Leituras automáticas dos 12 meses de dados e da previsão.</p>
          </div>
        </div>
        <ol className="insights insights--grade">
          {frases.map((f) => (
            <li key={f.titulo}>
              <h3>{f.titulo}</h3>
              <p>{f.texto}</p>
              <p className="acao">Sugestão: {f.acao}</p>
            </li>
          ))}
          <li className="insights__dinheiro">
            <h3>Esperar custa caro</h3>
            <p>Atender agora os {economia.quantidade} relatos em aberto evita cerca de <b>{reais(economia.total)}</b> em reparos maiores nos próximos 6 meses.</p>
            <p className="acao">
              <a href="#/prioridades" onClick={(e) => { e.preventDefault(); aoIrPrioridades(); }}>Ver prioridades e premissas de custo →</a>
            </p>
          </li>
        </ol>
      </section>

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
