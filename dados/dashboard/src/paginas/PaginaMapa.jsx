// Página 2 · Mapa: onde está (ocorrências) e onde vai estar (previsões).
import { CATEGORIAS } from '../analise.js';
import { nomeMes } from '../Graficos.jsx';
import Mapa from '../Mapa.jsx';
import Recentes from '../Recentes.jsx';

const CAT = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c]));
const RISCO = { alto: ['▲', 'Alto'], medio: ['◆', 'Médio'], baixo: ['●', 'Baixo'] };
const decimal = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 });

/** Onde os problemas vão surgir no próximo mês, por bairro (prever() em analise.js). */
function OndeSurgem({ previsao }) {
  const maior = Math.max(1, ...previsao.bairros.map((b) => b.esperado));
  return (
    <section className="cartao" id="previsao">
      <div className="cartao__topo">
        <div>
          <h2>Onde os problemas vão surgir · {nomeMes(previsao.mes)}</h2>
          <p className="sub">
            Cerca de <strong>{Math.round(previsao.total)} relatos</strong> na cidade, com {previsao.chuva} mm de chuva previstos (fictício).
            Não segue os filtros.
          </p>
        </div>
      </div>
      <ul className="previsao-categorias">
        {previsao.categorias.map((c) => (
          <li key={c.id} title={c.motivo}><i className="ponto" style={{ background: c.cor }} />{c.rotulo}: <b>{decimal(c.total)}</b></li>
        ))}
      </ul>
      <div className="rolagem">
        <table>
          <thead><tr><th>Bairro</th><th>Esperado no mês</th><th>O que pode acontecer</th><th>Risco</th></tr></thead>
          <tbody>
            {previsao.bairros.map((b) => (
              <tr key={b.bairro}>
                <td>{b.bairro}</td>
                <td>
                  <span className="medidor"><span className="barras__trilho"><i style={{ width: `${(b.esperado / maior) * 100}%` }} /></span><b>{decimal(b.esperado)}</b></span>
                </td>
                <td className="alertas">
                  {b.alertas.length ? b.alertas.map((a) => (
                    <span key={a.categoria}><i className="ponto" style={{ background: CAT[a.categoria].cor }} />{a.texto}</span>
                  )) : <span className="apagado">Sem alerta</span>}
                </td>
                <td><span className={`risco risco--${b.risco}`}><span aria-hidden="true">{RISCO[b.risco][0]}</span> {RISCO[b.risco][1]}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details className="metodo">
        <summary>Ver método</summary>
        <p className="nota">
        Buraco e esgoto seguem uma reta entre chuva do mês e relatos (R² {previsao.categorias.filter((c) => c.r2 != null).map((c) => `${c.rotulo.toLowerCase()} ${c.r2.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}`).join(', ')});
        desmatamento segue a época do ano; descarte, a média dos últimos 3 meses. O total é repartido pela fatia de cada bairro no histórico.
        Os alertas somam o problema ao clima do mês. É uma estimativa simples, não um modelo validado.
        </p>
      </details>
    </section>
  );
}

export default function PaginaMapa({ relatos, bairros, foco, aoEscolher, aoFocar, previsao, riscos, recentes }) {
  return (
    <>
      <Mapa relatos={relatos} bairros={bairros} foco={foco} aoEscolher={aoEscolher} previsao={previsao} riscos={riscos} grande />
      {recentes && <Recentes relatos={recentes} aoEscolher={aoEscolher} aoFocar={aoFocar} focoId={foco?.id} />}
      <OndeSurgem previsao={previsao} />
    </>
  );
}
