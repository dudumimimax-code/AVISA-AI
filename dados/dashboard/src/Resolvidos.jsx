import { useState } from 'react';
import { CATEGORIAS, NIVEIS } from './analise.js';
import { dataBR, pct } from './formato.js';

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
export default function Resolvidos({ dados, foco, aoVer }) {
  const [todos, setTodos] = useState(false);
  const { lista } = dados;
  return (
    <section className="cartao">
      <div className="cartao__topo">
        <div>
          <h2>Problemas resolvidos</h2>
          <p className="sub">
            Relatos do período filtrado que já foram solucionados, dos consertos mais recentes para os mais antigos.
            Não segue o filtro de situação.
          </p>
        </div>
        {lista.length > 8 && (
          <button type="button" className="botao" onClick={() => setTodos(!todos)}>
            {todos ? 'Mostrar 8' : `Mostrar todos (${lista.length})`}
          </button>
        )}
      </div>

      {lista.length === 0 ? <p className="vazio">Nenhum relato resolvido com estes filtros.</p> : (
        <>
          <dl className="numeros">
            <div><dt>Resolvidos</dt><dd>{lista.length}</dd><small>{pct(lista.length, dados.validados)} dos {dados.validados} validados</small></div>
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

          <div className={`rolagem${todos ? ' rolagem--alta' : ''}`}>
            <table>
              <thead>
                <tr><th>Protocolo</th><th>Nível</th><th>Categoria</th><th>Bairro</th><th>Relatado em</th><th>Resolvido em</th><th className="num">Prazo</th><th><span className="oculto">Mapa</span></th></tr>
              </thead>
              <tbody>
                {lista.slice(0, todos ? undefined : 8).map((r) => (
                  <tr key={r.id} className={foco?.id === r.id ? 'sel' : undefined}>
                    <td className="num-fixo">{r.protocolo}</td>
                    <td><span className={`nivel nivel--${r.nivel}`}>{NIVEIS[r.nivel]}</span></td>
                    <td><i className="ponto" style={{ background: CAT[r.categoria].cor }} />{CAT[r.categoria].rotulo}</td>
                    <td>{r.bairro}</td>
                    <td className="num-fixo">{dataBR(r.data)}</td>
                    <td className="num-fixo">{dataBR(r.resolvido_em)}</td>
                    <td className="num">{dias(r.dias)}</td>
                    <td><button type="button" className="botao botao--mini" onClick={() => aoVer(r)}>Ver no mapa</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
