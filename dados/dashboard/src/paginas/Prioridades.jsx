// Página 3 · Prioridades: o que fazer primeiro. Fila por risco de agravar; a ficha traz a previsão e a explicação.
import { useState } from 'react';
import { CATEGORIAS, NIVEIS } from '../analise.js';
import { ComoFunciona, ResumoRisco, SeloRisco } from '../Agravamento.jsx';

const CAT = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c]));
const MOSTRAR = 12;

export default function Prioridades({ pendentes, riscos, modelo, ordem, aoMudarOrdem, aoAbrir, aoVerNoMapa }) {
  const [tudo, setTudo] = useState(false);
  return (
    <>
      <ResumoRisco riscos={riscos} ids={pendentes.map((r) => r.id)} />

      <section className="cartao">
        <div className="cartao__topo">
          <div>
            <h2>Fila de atendimento</h2>
            <p className="sub">
              {ordem === 'risco'
                ? 'Em aberto no recorte, pela chance de agravar em 6 meses (previsão). Toque em "Ver relato" para ver a previsão e a explicação.'
                : 'Em aberto no recorte, dos mais graves e antigos para os demais.'}
            </p>
          </div>
          <div className="botoes">
            <div className="alternar" role="group" aria-label="Ordem da fila">
              {[['risco', 'Risco de agravar'], ['gravidade', 'Gravidade']].map(([id, nome]) => (
                <button key={id} type="button" aria-pressed={ordem === id} onClick={() => aoMudarOrdem(id)}>{nome}</button>
              ))}
            </div>
            {pendentes.length > MOSTRAR && (
              <button type="button" className="botao" onClick={() => setTudo(!tudo)}>
                {tudo ? `Mostrar ${MOSTRAR}` : `Mostrar todos (${pendentes.length})`}
              </button>
            )}
          </div>
        </div>
        {pendentes.length === 0 ? <p className="vazio">Nenhum relato em aberto com estes filtros.</p> : (
          <div className="rolagem">
            <table>
              <thead>
                <tr><th>Protocolo</th><th>Agravar em 6 meses</th><th>Nível</th><th>Categoria</th><th>Bairro</th><th className="num">Dias aberto</th><th><span className="oculto">Ações</span></th></tr>
              </thead>
              <tbody>
                {pendentes.slice(0, tudo ? undefined : MOSTRAR).map((r) => (
                  <tr key={r.id}>
                    <td className="num-fixo">{r.protocolo}</td>
                    <td><SeloRisco a={riscos.get(r.id)} /></td>
                    <td><span className={`nivel nivel--${r.nivel}`}>{NIVEIS[r.nivel]}</span></td>
                    <td><i className="ponto" style={{ background: CAT[r.categoria].cor }} />{CAT[r.categoria].rotulo}</td>
                    <td>{r.bairro}</td>
                    <td className="num">{r.dias}</td>
                    <td className="acoes">
                      <button type="button" className="botao botao--mini botao--forte" onClick={() => aoAbrir(r)}>Ver relato</button>
                      <button type="button" className="botao botao--mini" onClick={() => aoVerNoMapa(r)}>Ver no mapa</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ComoFunciona modelo={modelo} />
    </>
  );
}
