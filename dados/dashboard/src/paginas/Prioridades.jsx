// Página 3 · Prioridades: o que fazer primeiro.
// Custo de esperar → resumo de risco → matriz (a fila inteira num quadro) → fila → método (recolhido).
import { useState } from 'react';
import { CATEGORIAS, NIVEIS } from '../analise.js';
import { ComoFunciona, ResumoRisco, SeloRisco } from '../Agravamento.jsx';
import { MATRIZ, MatrizPrioridade } from '../GraficosChart.jsx';
import { Economia, reais } from '../Negocio.jsx';
import { economia } from '../preditivo.js';

const CAT = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c]));
const MOSTRAR = 12;
const ORDENS = [['risco', 'Risco de agravar'], ['economia', 'Economia'], ['gravidade', 'Gravidade']];
const DESCRICAO = {
  risco: 'pela chance de agravar em 6 meses',
  economia: 'pelo custo evitado ao atender agora',
  gravidade: 'dos mais graves e antigos para os demais',
};

export default function Prioridades({ pendentes, riscos, modelo, ordem, aoMudarOrdem, aoAbrir, aoVerNoMapa, custos, aoMudarCustos }) {
  const [tudo, setTudo] = useState(false);
  const valor = (r) => (riscos.has(r.id) ? economia(r.categoria, riscos.get(r.id).f180, custos) : 0);
  const porCategoria = CATEGORIAS.map((c) => {
    const dela = pendentes.filter((r) => r.categoria === c.id);
    return { id: c.id, quantidade: dela.length, economia: dela.reduce((s, r) => s + valor(r), 0) };
  });
  const total = porCategoria.reduce((s, c) => s + c.economia, 0);
  const pontos = pendentes.filter((r) => riscos.has(r.id)).map((r) => ({ r, a: riscos.get(r.id) }));
  const agirJa = pontos.filter((p) => p.a.f180 >= MATRIZ.risco && p.r.dias >= MATRIZ.dias).length;
  const antecipar = pontos.filter((p) => p.a.f180 >= MATRIZ.risco && p.r.dias < MATRIZ.dias).length;

  return (
    <>
      <Economia total={total} quantidade={pendentes.length} porCategoria={porCategoria} custos={custos} aoMudarCustos={aoMudarCustos} />

      <ResumoRisco riscos={riscos} ids={pendentes.map((r) => r.id)} />

      <section className="cartao">
        <div className="cartao__topo">
          <div>
            <h2>Matriz de prioridade</h2>
            <p className="sub">Cada ponto é um relato em aberto: à direita, mais chance de piorar; acima, mais dias esperando.</p>
          </div>
          <div className="selos-quadrante">
            <span className="selo-quadrante selo-quadrante--agir" title={`Risco de ${Math.round(MATRIZ.risco * 100)}% ou mais e ${MATRIZ.dias}+ dias em aberto`}>
              Agir já <b>{agirJa}</b>
            </span>
            <span className="selo-quadrante selo-quadrante--antecipar" title={`Risco de ${Math.round(MATRIZ.risco * 100)}% ou mais, aberto há menos de ${MATRIZ.dias} dias`}>
              Antecipar <b>{antecipar}</b>
            </span>
          </div>
        </div>
        <MatrizPrioridade pontos={pontos} aoEscolher={aoAbrir} />
      </section>

      <section className="cartao">
        <div className="cartao__topo">
          <div>
            <h2>Fila de atendimento</h2>
            <p className="sub">Relatos em aberto, {DESCRICAO[ordem]}.</p>
          </div>
          <div className="botoes">
            <div className="alternar" role="group" aria-label="Ordem da fila">
              {ORDENS.map(([id, nome]) => (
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
                <tr>
                  <th>Protocolo</th><th>Agravar em 6 meses</th><th className="num">Economia</th><th>Nível</th><th>Categoria</th>
                  <th>Bairro</th><th className="num">Dias aberto</th><th><span className="oculto">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {pendentes.slice(0, tudo ? undefined : MOSTRAR).map((r) => (
                  <tr key={r.id}>
                    <td className="num-fixo">{r.protocolo}</td>
                    <td><SeloRisco a={riscos.get(r.id)} /></td>
                    <td className="num">{reais(valor(r))}</td>
                    <td><span className={`nivel nivel--${r.nivel}`}>{NIVEIS[r.nivel]}</span></td>
                    <td><i className="ponto" style={{ background: CAT[r.categoria].cor }} />{CAT[r.categoria].rotulo}</td>
                    <td>{r.bairro}</td>
                    <td className="num">{r.dias}</td>
                    <td className="acoes">
                      <button type="button" className="botao botao--mini botao--forte" onClick={() => aoAbrir(r)} aria-label={`Ver relato ${r.protocolo}`}>Relato</button>
                      <button type="button" className="botao botao--mini" onClick={() => aoVerNoMapa(r)} aria-label={`Ver ${r.protocolo} no mapa`}>Mapa</button>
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
