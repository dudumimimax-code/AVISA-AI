import { CATEGORIAS } from './analise.js';
import { dataBR } from './formato.js';

const CAT = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c]));

/** Aba do piloto: o que a IA recusou e por quê, para a equipe conferir se ela acertou. */
export default function Recusados({ relatos, aoEscolher }) {
  const lista = [...relatos].sort((a, b) => String(b.criado_em || b.data).localeCompare(String(a.criado_em || a.data)));
  const reais = lista.filter((r) => r.real).length;
  return (
    <section className="cartao">
      <div className="cartao__topo">
        <div>
          <h2>Recusados pela IA · {lista.length}</h2>
          <p className="sub">
            Relatos que a IA não aceitou (foto falsa, fora do tema, repetida ou fora de Cotia). Só para a equipe do piloto
            conferir se a IA acertou. {reais} {reais === 1 ? 'é real' : 'são reais'}; os demais são exemplos fictícios.
          </p>
        </div>
      </div>
      {lista.length === 0 ? <p className="vazio">Nenhum relato recusado com esta origem de dados.</p> : (
        <div className="rolagem">
          <table>
            <thead>
              <tr><th>Recebido</th><th>Categoria escolhida</th><th>Bairro</th><th>O que a IA viu</th><th>Origem</th><th><span className="oculto">Ações</span></th></tr>
            </thead>
            <tbody>
              {lista.map((r) => (
                <tr key={r.id}>
                  <td>{dataBR(r.data)}</td>
                  <td><i className="ponto" style={{ background: CAT[r.categoria]?.cor }} />{CAT[r.categoria]?.rotulo || r.categoria}</td>
                  <td>{r.bairro}</td>
                  <td className="motivo">{r.justificativa || '–'}</td>
                  <td>{r.real ? 'Real' : 'Fictício'}</td>
                  <td><button type="button" className="botao botao--mini" onClick={() => aoEscolher(r)}>Ver relato</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
