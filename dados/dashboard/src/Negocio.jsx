// Blocos de gestão: funil do relato e economia estimada (custo de esperar x agir agora).
import { CATEGORIAS } from './analise.js';

export const reais = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '—');

/** Funil do relato: chegou → passou pela IA → validado → resolvido, com o que ficou em cada etapa. */
export function Funil({ f }) {
  const etapas = [
    { rotulo: 'Relatos recebidos', valor: f.recebidos, nota: 'tudo que chegou pelo app' },
    { rotulo: 'Passaram pela IA', valor: f.recebidos - f.barrados, nota: `${f.barrados} barrados (foto falsa, repetida, fora do tema ou fora de Cotia)` },
    { rotulo: 'Validados', valor: f.validados, nota: `${f.porIA} direto pela IA · ${f.porVizinhos} confirmados pelos vizinhos · ${f.aguardando} aguardando vizinhos` },
    { rotulo: 'Resolvidos', valor: f.resolvidos, nota: `${pct(f.resolvidos, f.validados)} dos validados` },
  ];
  const maior = Math.max(1, f.recebidos);
  return (
    <ol className="funil">
      {etapas.map((e, i) => (
        <li key={e.rotulo}>
          <div className="funil__cabeca">
            <span>{e.rotulo}</span>
            <strong>{e.valor.toLocaleString('pt-BR')}</strong>
            {i > 0 && <small>{pct(e.valor, etapas[i - 1].valor)} da etapa anterior</small>}
          </div>
          <span className="funil__barra" style={{ width: `${Math.max(2, (e.valor / maior) * 100)}%` }} />
          <small className="funil__nota">{e.nota}</small>
        </li>
      ))}
    </ol>
  );
}

/**
 * Economia ao agir agora, com as premissas de custo editáveis.
 * `porCategoria`: [{ id, quantidade, economia }] dos relatos em aberto.
 */
export function Economia({ total, quantidade, porCategoria, custos, aoMudarCustos }) {
  const mudar = (id, campo) => (e) => {
    const v = Math.max(0, Number(e.target.value) || 0);
    aoMudarCustos({ ...custos, [id]: { ...custos[id], [campo]: v } });
  };
  return (
    <section className="cartao economia">
      <div className="economia__topo">
        <div>
          <span className="economia__rotulo">Custo evitado ao atender agora</span>
          <strong className="economia__valor">{reais(total)}</strong>
          <p className="sub">
            Estimativa para os {quantidade} relatos em aberto: quanto a prefeitura deixa de gastar atendendo hoje em vez de
            esperar 6 meses e atender o problema já agravado. Calculado com a chance de agravar de cada relato.
          </p>
        </div>
        <ul className="economia__categorias">
          {porCategoria.filter((c) => c.quantidade).map((c) => {
            const cat = CATEGORIAS.find((x) => x.id === c.id);
            return <li key={c.id}><i className="ponto" style={{ background: cat.cor }} />{cat.rotulo}: <b>{reais(c.economia)}</b> <small>({c.quantidade})</small></li>;
          })}
        </ul>
      </div>
      <details className="premissas">
        <summary>Premissas de custo (valores de referência, editáveis)</summary>
        <p className="nota">Valores ilustrativos por ocorrência, não são preços da Prefeitura de Cotia. Altere para simular outros cenários; vale para o painel todo.</p>
        <div className="rolagem">
          <table>
            <thead><tr><th>Categoria</th><th>Atender agora</th><th className="num">R$</th><th>Depois de agravar</th><th className="num">R$</th></tr></thead>
            <tbody>
              {CATEGORIAS.map((c) => (
                <tr key={c.id}>
                  <td><i className="ponto" style={{ background: c.cor }} />{c.rotulo}</td>
                  <td>{custos[c.id].agoraTexto}</td>
                  <td className="num"><input type="number" min="0" step="100" value={custos[c.id].agora} onChange={mudar(c.id, 'agora')} aria-label={`${c.rotulo}: custo de atender agora`} /></td>
                  <td>{custos[c.id].agravadoTexto}</td>
                  <td className="num"><input type="number" min="0" step="500" value={custos[c.id].agravado} onChange={mudar(c.id, 'agravado')} aria-label={`${c.rotulo}: custo depois de agravar`} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="nota">Conta: economia = chance de agravar em 6 meses × (custo depois de agravar − custo de atender agora).</p>
      </details>
    </section>
  );
}
