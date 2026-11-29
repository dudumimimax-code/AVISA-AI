// Visão geral: o que aconteceu. Resumo do dia, indicadores, evolução, funil, categorias, bairros e resolvidos.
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
 * Mini comparativo com 30 dias atrás, numa linha curta: "▲ 18% em 30 dias".
 * O "antes → agora" (`de`) aparece só ao passar o mouse, para o card ficar limpo.
 */
function Variacao({ v, estado, de }) {
  if (v?.variacao == null) return <small title="Sem base para comparar com 30 dias atrás">Sem comparação</small>;
  const sinal = v.variacao > 0 ? '▲' : v.variacao < 0 ? '▼' : '■';
  const quanto = v.unidade === 'pp' ? `${Math.abs(v.variacao)} p.p.` : `${Math.abs(v.variacao)}%`;
  return (
    <small className={`variacao${estado ? ` variacao--${estado}` : ''}`} title={`${quanto} em relação a 30 dias atrás${de ? `: ${de}` : ''}`}>
      <span aria-hidden="true">{sinal}</span> {quanto} em 30 dias
    </small>
  );
}

const inteiro = (n) => Math.round(n).toLocaleString('pt-BR');

/**
 * Card do topo: só título, número e tendência. Cada linha é curta e não quebra (se não couber, termina em "…").
 * A faixa lateral e o texto da tendência usam a mesma cor: verde melhorou, vermelho piorou.
 * Com `alerta` (urgentes nível III em aberto), o card inteiro fica vermelho, qualquer que seja a tendência.
 */
function Indicador({ rotulo, valor, alerta, v, bom, de }) {
  const estado = alerta ? 'ruim' : sentido(v, bom);
  return (
    <div className={`indicador${estado ? ` indicador--${estado}` : ''}${alerta ? ' indicador--alerta' : ''}`}>
      <span title={rotulo}>{rotulo}</span>
      <strong>{valor}</strong>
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
      {/* Primeiro o resumo (escrito pelo LLM): o que o gestor precisa saber antes dos números e gráficos. */}
      <ResumoDoDia fatos={fatos} frases={frases} economia={economia} aoIrPrioridades={aoIrPrioridades} />

      <div className="indicadores indicadores--5">
        <Indicador
          rotulo="Relatos recebidos"
          valor={numero(kpi.recebidos)}
          v={t.recebidos}
          de={`${t.recebidos.anterior} → ${t.recebidos.atual} relatos`}
        />
        <Indicador
          rotulo="Relatos validados pela IA"
          valor={pct(kpi.porIA, kpi.validados)}
          v={t.taxaIA}
          bom="subir"
          de={t.taxaIA.variacao == null ? '' : `${inteiro(t.taxaIA.anterior)}% → ${inteiro(t.taxaIA.atual)}%`}
        />
        <Indicador
          rotulo="Casos em aberto"
          valor={numero(kpi.abertos)}
          v={t.abertos}
          bom="descer"
          de={`${t.abertos.anterior} → ${t.abertos.atual} em aberto`}
        />
        <Indicador
          rotulo="Casos urgentes em aberto"
          valor={numero(kpi.urgentes)}
          alerta={kpi.urgentes > 0}
          v={t.urgentes}
          bom="descer"
          de={`${t.urgentes.anterior} → ${t.urgentes.atual} urgentes`}
        />
        <Indicador
          rotulo="Mediana de tempo até resolver"
          valor={kpi.medianaDias == null ? '—' : `${numero(Math.round(kpi.medianaDias))} dias`}
          v={t.prazo}
          bom="descer"
          de={t.prazo.variacao == null ? '' : `${inteiro(t.prazo.anterior)} → ${inteiro(t.prazo.atual)} dias`}
        />
      </div>

      <section className="cartao">
        <div className="cartao__topo">
          <div>
            <h2>Evolução mensal: relatos e chuva</h2>
            <p className="sub">Relatos por mês e categoria, com a chuva. Ignora o filtro de período. * mês em andamento.</p>
          </div>
        </div>
        <EvolucaoMensal serie={serie} />
      </section>

      {/* Logo abaixo da evolução, com os mesmos meses: dá para ler os dois gráficos juntos. */}
      <section className="cartao">
        <div className="cartao__topo">
          <div>
            <h2>A fila está crescendo?</h2>
            <p className="sub">Entradas × saídas por mês e o total em aberto no fim do mês. Ignora o filtro de período.</p>
          </div>
        </div>
        <FluxoMensal fluxo={fluxo} />
      </section>

      <div className="grade-duas">
        <section className="cartao">
          <div className="cartao__topo">
            <div>
              <h2>Do relato à solução</h2>
              <p className="sub">Em que etapa está cada relato do período.</p>
            </div>
          </div>
          <Funil f={funil} />
        </section>

        <section className="cartao">
          <div className="cartao__topo">
            <div>
              <h2>Categorias e gravidade</h2>
              <p className="sub">Relatos do período por categoria e nível.</p>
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
