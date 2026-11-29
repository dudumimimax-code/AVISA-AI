import { CATEGORIAS, NIVEIS, STATUS } from './analise.js';
import { dataBR } from './formato.js';

const CAT = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c]));

/** Relatos que chegaram pelo app, do mais novo para o mais antigo. Mesma tabela da fila; a foto fica na ficha. */
export default function Recentes({ relatos, aoEscolher, aoFocar, focoId }) {
  const lista = [...relatos].sort((a, b) => String(b.criado_em || b.data).localeCompare(String(a.criado_em || a.data))).slice(0, 12);
  return (
    <section className="cartao">
      <div className="cartao__topo">
        <div>
          <h2>Últimos relatos recebidos</h2>
          <p className="sub">Enviados pelo app e analisados pela IA, do mais novo para o mais antigo.</p>
        </div>
      </div>
      {lista.length === 0 ? <p className="vazio">Nenhum relato real com estes filtros ainda.</p> : (
        <div className="rolagem">
          <table>
            <thead>
              <tr><th>Protocolo</th><th>Nível</th><th>Categoria</th><th>Bairro</th><th>Situação</th><th>Recebido</th><th><span className="oculto">Ações</span></th></tr>
            </thead>
            <tbody>
              {lista.map((r) => (
                <tr key={r.id} className={focoId === r.id ? 'sel' : undefined}>
                  <td className="num-fixo">{r.protocolo}</td>
                  <td><span className={`nivel nivel--${r.nivel}`}>{NIVEIS[r.nivel]}</span></td>
                  <td><i className="ponto" style={{ background: CAT[r.categoria].cor }} />{CAT[r.categoria].rotulo}</td>
                  <td>{r.bairro}</td>
                  <td>{STATUS[r.status]}</td>
                  <td>{dataBR(r.data)}</td>
                  <td>
                    <button type="button" className="botao botao--mini" onClick={() => aoFocar(r)}>Ver no mapa</button>{' '}
                    <button type="button" className="botao botao--mini" onClick={() => aoEscolher(r)}>Ver relato</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
