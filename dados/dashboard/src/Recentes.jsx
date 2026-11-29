import { CATEGORIAS, NIVEIS } from './analise.js';
import { Foto } from './Detalhe.jsx';
import { dataBR } from './formato.js';

const CAT = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c]));

/** Relatos que chegaram pelo app, do mais novo para o mais antigo, com a foto à vista. */
export default function Recentes({ relatos, aoEscolher }) {
  const lista = [...relatos].sort((a, b) => String(b.criado_em || b.data).localeCompare(String(a.criado_em || a.data))).slice(0, 12);
  return (
    <section className="cartao">
      <div className="cartao__topo">
        <div>
          <h2>Últimos relatos recebidos</h2>
          <p className="sub">Enviados pelo app, com a foto analisada pela IA. Toque para ver o relato.</p>
        </div>
      </div>
      {lista.length === 0 ? <p className="vazio">Nenhum relato real com estes filtros ainda.</p> : (
        <ul className="recentes">
          {lista.map((r) => (
            <li key={r.id}>
              <button type="button" className="recente" onClick={() => aoEscolher(r)}>
                <Foto r={r} className="recente__foto" />
                <span className="recente__texto">
                  <b><i className="ponto" style={{ background: CAT[r.categoria].cor }} />{CAT[r.categoria].rotulo}</b>
                  <span className={`nivel nivel--${r.nivel}`}>{NIVEIS[r.nivel]}</span>
                  <small>{r.bairro} · {dataBR(r.data)}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
