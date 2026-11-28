import { CATEGORIAS, NIVEIS } from './analise.js';
import { pct } from './formato.js';

const CAT = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c]));
const dias = (v) => (v === null ? '–' : `${v.toLocaleString('pt-BR')} ${v === 1 ? 'dia' : 'dias'}`);

function Resumo({ titulo, linhas, nome }) {
  return (
    <div className="rolagem">
      <table>
        <thead>
          <tr><th>{titulo}</th><th className="num">Resolvidos</th><th className="num">% dos validados</th><th className="num">Prazo mediano</th></tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.id}>
              <td>{nome(l.id)}</td>
              <td className="num">{l.resolvidos} de {l.validados}</td>
              <td className="num">{pct(l.resolvidos, l.validados)}</td>
              <td className="num">{dias(l.medianaDias)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Painel do que a prefeitura já resolveu no recorte dos filtros. */
export default function Resolvidos({ dados }) {
  const { total } = dados;
  return (
    <section className="cartao">
      <div className="cartao__topo">
        <div>
          <h2>Problemas resolvidos</h2>
          <p className="sub">Relatos do período filtrado que já foram solucionados. Não segue o filtro de situação.</p>
        </div>
      </div>

      {total === 0 ? <p className="vazio">Nenhum relato resolvido com estes filtros.</p> : (
        <>
          <dl className="numeros">
            <div><dt>Resolvidos</dt><dd>{total}</dd><small>{pct(total, dados.validados)} dos {dados.validados} validados</small></div>
            <div><dt>Consertados nos últimos 30 dias</dt><dd>{dados.ultimos30}</dd><small>Entre os relatos do recorte</small></div>
            <div><dt>Prazo mediano</dt><dd>{dias(dados.medianaDias)}</dd><small>Do relato à solução</small></div>
          </dl>

          <div className="resumos">
            <Resumo titulo="Categoria" linhas={dados.porCategoria.filter((l) => l.validados)} nome={(id) => (
              <><i className="ponto" style={{ background: CAT[id].cor }} />{CAT[id].rotulo}</>
            )} />
            <Resumo titulo="Gravidade" linhas={dados.porNivel.filter((l) => l.validados)} nome={(id) => (
              <span className={`nivel nivel--${id}`}>{NIVEIS[id]}</span>
            )} />
          </div>
        </>
      )}
    </section>
  );
}
