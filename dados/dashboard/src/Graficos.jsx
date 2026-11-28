import { useEffect, useRef, useState } from 'react';
import { CATEGORIAS } from './analise.js';

const NOMES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const nomeMes = (mes) => `${NOMES[Number(mes.slice(5)) - 1]}/${mes.slice(2, 4)}`;

function useLargura() {
  const ref = useRef(null);
  const [largura, setLargura] = useState(600);
  useEffect(() => {
    const obs = new ResizeObserver(([e]) => setLargura(e.contentRect.width));
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);
  return [ref, largura];
}

// Teto "redondo" do eixo, sempre divisível em 4 partes inteiras.
function teto(max) {
  const passos = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500];
  return 4 * (passos.find((p) => p * 4 >= max) ?? Math.ceil(max / 4));
}

// Coluna com topo arredondado (4px) e base reta.
function coluna(x, y, w, h, arredondar) {
  const r = arredondar ? Math.min(4, w / 2, h) : 0;
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

const ESQ = 36;

function Eixo({ maximo, altura, topo, largura }) {
  return [0, 1, 2, 3, 4].map((i) => {
    const y = topo + altura - (altura * i) / 4;
    return (
      <g key={i}>
        <line x1={ESQ} x2={largura} y1={y} y2={y} className={i ? 'grade' : 'base'} />
        <text x={ESQ - 6} y={y + 4} textAnchor="end">{(maximo * i) / 4}</text>
      </g>
    );
  });
}

/** Relatos por mês (empilhado por categoria) e, embaixo, a chuva: dois gráficos, um eixo cada. */
export function Mensal({ dados, categorias }) {
  const [ref, largura] = useLargura();
  const [ativo, setAtivo] = useState(null);
  const [tabela, setTabela] = useState(false);
  const series = CATEGORIAS.filter((c) => !categorias || c.id === categorias);
  const banda = (largura - ESQ) / (dados.length || 1);
  const w = Math.min(24, banda * 0.62);
  const x = (i) => ESQ + banda * i + (banda - w) / 2;
  const maxRel = teto(Math.max(1, ...dados.map((d) => d.total)));
  const maxChuva = teto(Math.max(1, ...dados.map((d) => d.chuva_mm)));
  const H = 180;
  const HC = 80;
  const cada = Math.ceil(44 / banda);
  const sel = ativo === null ? null : dados[ativo];

  const alvos = (altura) => dados.map((d, i) => (
    <rect
      key={d.mes} x={ESQ + banda * i} y={0} width={banda} height={altura} className="alvo" tabIndex={0}
      aria-label={`${nomeMes(d.mes)}: ${d.total} relatos, ${d.chuva_mm} milímetros de chuva`}
      onMouseEnter={() => setAtivo(i)} onFocus={() => setAtivo(i)} onBlur={() => setAtivo(null)}
    />
  ));
  const rotulosX = (y) => dados.map((d, i) => i % cada === 0 && (
    <text key={d.mes} x={x(i) + w / 2} y={y} textAnchor="middle">{nomeMes(d.mes)}</text>
  ));

  return (
    <section className="cartao">
      <div className="cartao__topo">
        <div>
          <h2>Relatos por mês e chuva</h2>
          <p className="sub">O primeiro e o último mês do período podem estar incompletos.</p>
        </div>
        <button type="button" className="botao" onClick={() => setTabela(!tabela)}>{tabela ? 'Ver gráfico' : 'Ver tabela'}</button>
      </div>

      {series.length > 1 && !tabela && (
        <ul className="legenda">{series.map((c) => <li key={c.id}><i style={{ background: c.cor }} />{c.rotulo}</li>)}</ul>
      )}

      <div ref={ref}>
        {tabela ? (
          <div className="rolagem">
            <table>
              <thead>
                <tr><th>Mês</th>{series.map((c) => <th key={c.id} className="num">{c.rotulo}</th>)}<th className="num">Total</th><th className="num">Chuva (mm)</th></tr>
              </thead>
              <tbody>
                {dados.map((d) => (
                  <tr key={d.mes}><td>{nomeMes(d.mes)}</td>{series.map((c) => <td key={c.id} className="num">{d[c.id]}</td>)}<td className="num">{d.total}</td><td className="num">{d.chuva_mm}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grafico" onMouseLeave={() => setAtivo(null)}>
            <svg width={largura} height={H + 30} role="group" aria-label="Relatos por mês">
              <Eixo maximo={maxRel} altura={H} topo={8} largura={largura} />
              {dados.map((d, i) => {
                let y = H + 8;
                const partes = series.filter((c) => d[c.id] > 0);
                return (
                  <g key={d.mes} opacity={ativo === null || ativo === i ? 1 : 0.45}>
                    {partes.map((c, k) => {
                      const h = (d[c.id] / maxRel) * H;
                      y -= h;
                      const folga = k ? 2 : 0; // 2px de fundo entre os pedaços
                      return <path key={c.id} d={coluna(x(i), y, w, Math.max(0.5, h - folga), k === partes.length - 1)} fill={c.cor} />;
                    })}
                  </g>
                );
              })}
              {rotulosX(H + 26)}
              {alvos(H + 30)}
            </svg>
            <p className="titulinho">Chuva (mm)</p>
            <svg width={largura} height={HC + 30} role="group" aria-label="Chuva por mês em milímetros">
              <Eixo maximo={maxChuva} altura={HC} topo={8} largura={largura} />
              {dados.map((d, i) => {
                const h = (d.chuva_mm / maxChuva) * HC;
                return <path key={d.mes} d={coluna(x(i), HC + 8 - h, w, h, true)} className="chuva" opacity={ativo === null || ativo === i ? 1 : 0.45} />;
              })}
              {rotulosX(HC + 26)}
              {alvos(HC + 30)}
            </svg>
            {sel && (
              <div className="dica" style={x(ativo) > largura / 2 ? { right: largura - x(ativo) + 8 } : { left: x(ativo) + w + 8 }}>
                <strong>{nomeMes(sel.mes)} · {sel.total} relatos</strong>
                {series.map((c) => <span key={c.id}><i style={{ background: c.cor }} />{c.rotulo}<b>{sel[c.id]}</b></span>)}
                <span><i className="chuva-cor" />Chuva<b>{sel.chuva_mm} mm</b></span>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

/** Barras horizontais por bairro; clicar filtra o painel. */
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
      <ul className="barras">
        {dados.map((d) => (
          <li key={d.bairro}>
            <button type="button" aria-pressed={selecionado === d.bairro} onClick={() => aoEscolher(selecionado === d.bairro ? '' : d.bairro)}>
              <span className="barras__nome">{d.bairro}</span>
              <span className="barras__trilho">
                {d.total > 0 && <i style={{ width: `${(d.total / max) * 100}%` }} />}
              </span>
              <b>{d.total}</b>
              <small>{d.urgentes} nível III</small>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
