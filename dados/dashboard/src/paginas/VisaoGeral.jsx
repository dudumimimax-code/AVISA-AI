// Página 1 · Visão geral: o que aconteceu. Indicadores, evolução, categorias, bairros, resolvidos e insights.
import { pct } from '../formato.js';
import { Bairros } from '../Graficos.jsx';
import { CategoriaGravidade, EvolucaoMensal } from '../GraficosChart.jsx';
import Resolvidos from '../Resolvidos.jsx';

const numero = (n) => (n == null ? '—' : n.toLocaleString('pt-BR'));

/**
 * Mini comparativo com 30 dias atrás.
 * `bom`: 'subir' pinta de verde quando cresce, 'descer' pinta de verde quando cai; sem ele, fica neutro
 * (ex.: mais relatos pode ser só mais gente usando o app).
 * `contexto`: o texto entre parênteses, com os dois valores comparados.
 */
function Variacao({ v, bom, contexto }) {
  if (v?.variacao == null) return <small>Sem base para comparar com 30 dias atrás</small>;
  const sinal = v.variacao > 0 ? '▲' : v.variacao < 0 ? '▼' : '■';
  const melhorou = bom === 'subir' ? v.variacao > 0 : v.variacao < 0;
  const cor = !bom || v.variacao === 0 ? '' : melhorou ? ' variacao--boa' : ' variacao--ruim';
  const quanto = v.unidade === 'pp' ? `${Math.abs(v.variacao)} p.p.` : `${Math.abs(v.variacao)}%`;
  return (
    <small className={`variacao${cor}`}>
      <span aria-hidden="true">{sinal}</span> {quanto} {contexto}
    </small>
  );
}

const inteiro = (n) => Math.round(n).toLocaleString('pt-BR');

function Indicador({ rotulo, valor, detalhe, alerta, children }) {
  return (
    <div className={`indicador${alerta ? ' indicador--alerta' : ''}`}>
      <span>{rotulo}</span>
      <strong>{valor}</strong>
      {detalhe && <small>{detalhe}</small>}
      {children}
    </div>
  );
}

export default function VisaoGeral({ kpi, tendencia, serie, grupos, bairros, bairroSelecionado, aoEscolherBairro, resolvidos, frases }) {
  const t = tendencia;
  return (
    <>
      <div className="indicadores indicadores--5">
        <Indicador rotulo="Relatos recebidos" valor={numero(kpi.recebidos)} detalhe={`${kpi.validados} validados (${pct(kpi.validados, kpi.recebidos)})`}>
          <Variacao v={tendencia.recebidos} contexto={`nos últimos 30 dias (${t.recebidos.atual} contra ${t.recebidos.anterior})`} />
        </Indicador>
        <Indicador rotulo="Validados pela IA" valor={pct(kpi.porIA, kpi.validados)} detalhe={`${kpi.porIA} sem precisar dos vizinhos`}>
          <Variacao
            v={t.taxaIA}
            bom="subir"
            contexto={t.taxaIA.variacao == null ? '' : `nos últimos 30 dias (${inteiro(t.taxaIA.atual)}% contra ${inteiro(t.taxaIA.anterior)}%)`}
          />
        </Indicador>
        <Indicador rotulo="Em aberto" valor={numero(kpi.abertos)} detalhe={`${kpi.resolvidos} já resolvidos`}>
          <Variacao v={t.abertos} bom="descer" contexto={`desde 30 dias atrás (${t.abertos.anterior} → ${t.abertos.atual})`} />
        </Indicador>
        <Indicador rotulo="Urgentes em aberto" valor={numero(kpi.urgentes)} detalhe="Nível III sem solução" alerta={kpi.urgentes > 0}>
          <Variacao v={t.urgentes} bom="descer" contexto={`desde 30 dias atrás (${t.urgentes.anterior} → ${t.urgentes.atual})`} />
        </Indicador>
        <Indicador
          rotulo="Tempo até resolver"
          valor={kpi.medianaDias == null ? '—' : `${numero(Math.round(kpi.medianaDias))} dias`}
          detalhe="Mediana dos resolvidos no período"
        >
          <Variacao
            v={t.prazo}
            bom="descer"
            contexto={t.prazo.variacao == null ? '' : `nos últimos 30 dias (${inteiro(t.prazo.atual)} contra ${inteiro(t.prazo.anterior)} dias)`}
          />
        </Indicador>
      </div>

      <section className="cartao">
        <div className="cartao__topo">
          <div>
            <h2>Evolução mensal: relatos e chuva</h2>
            <p className="sub">Relatos recebidos por mês e categoria (sem os recusados), com a chuva do mês. Segue os filtros, menos o período. * mês em andamento.</p>
          </div>
        </div>
        <EvolucaoMensal serie={serie} />
      </section>

      <div className="grade-duas">
        <section className="cartao">
          <div className="cartao__topo">
            <div>
              <h2>Categorias e gravidade</h2>
              <p className="sub">Relatos no período, por categoria e nível dado pela IA.</p>
            </div>
          </div>
          <CategoriaGravidade grupos={grupos} />
        </section>

        <section className="cartao">
          <div className="cartao__topo">
            <div>
              <h2>3 insights do ano</h2>
              <p className="sub">Calculados automaticamente dos 12 meses de dados.</p>
            </div>
          </div>
          <ol className="insights">
            {frases.map((f) => (
              <li key={f.titulo}>
                <h3>{f.titulo}</h3>
                <p>{f.texto}</p>
                <p className="acao">Sugestão: {f.acao}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <Bairros dados={bairros} selecionado={bairroSelecionado} aoEscolher={aoEscolherBairro} />

      <Resolvidos dados={resolvidos} />
    </>
  );
}
