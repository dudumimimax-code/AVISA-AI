const NOMES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const nomeMes = (mes) => `${NOMES[Number(mes.slice(5)) - 1]}/${mes.slice(2, 4)}`;

/** Colunas por bairro; clicar filtra o painel. */
export function Bairros({ dados, selecionado, aoEscolher }) {
  const max = Math.max(1, ...dados.map((d) => d.total));
  return (
    <section className="cartao">
      <div className="cartao__topo">
        <div>
          <h2>Relatos por bairro</h2>
          <p className="sub">Clique num bairro para filtrar o painel.</p>
        </div>
      </div>
      <div className="rolagem">
        <ul className="colunas">
          {dados.map((d) => (
            <li key={d.bairro}>
              <button type="button" aria-pressed={selecionado === d.bairro} onClick={() => aoEscolher(selecionado === d.bairro ? '' : d.bairro)}>
                <span className="colunas__area">
                  <b>{d.total}</b>
                  {d.total > 0 && <i style={{ height: `${(d.total / max) * 160}px` }} />}
                </span>
                <span className="colunas__nome">{d.bairro}</span>
                <small>{d.urgentes} nível III</small>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
