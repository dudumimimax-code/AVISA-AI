import { useEffect, useMemo, useState } from 'react';
import base from '../../base_simulada.json';
import {
  CATEGORIAS, FILTROS_INICIAIS, NIVEIS, PERIODOS, SITUACOES, STATUS,
  fila, filtrar, filtrarRecorte, indicadores, insights, porBairro, prever, resolvidos,
} from './analise.js';
import Mapa from './Mapa.jsx';
import { buscarReais, planilhaLigada } from './reais.js';
import Resolvidos from './Resolvidos.jsx';
import { dataBR, pct } from './formato.js';
import { Bairros, nomeMes } from './Graficos.jsx';

// Com relatos reais, "hoje" é hoje de verdade (a base fictícia termina em gerado_para).
const HOJE_REAL = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10); // Brasília
const HOJE = planilhaLigada() && HOJE_REAL > base.gerado_para ? HOJE_REAL : base.gerado_para;
const ORIGENS = [['todos', 'Reais + fictícios'], ['reais', 'Só reais'], ['ficticios', 'Só fictícios']];
const CAT = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c]));
const RISCO = { alto: ['▲', 'Alto'], medio: ['◆', 'Médio'], baixo: ['●', 'Baixo'] };
const decimal = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 });

function Filtro({ rotulo, valor, aoMudar, opcoes, todos }) {
  return (
    <label className="filtro">
      <span>{rotulo}</span>
      <select value={valor} onChange={(e) => aoMudar(e.target.value)}>
        {todos && <option value="">{todos}</option>}
        {opcoes.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
      </select>
    </label>
  );
}

/** Caixas de marcação: nada marcado vale como "todos". */
function Escolhas({ rotulo, marcados, aoMudar, opcoes }) {
  const alternar = (id) => aoMudar(marcados.includes(id) ? marcados.filter((m) => m !== id) : [...marcados, id]);
  return (
    <fieldset className="escolhas">
      <legend>{rotulo}</legend>
      {opcoes.map(([id, nome, cor]) => (
        <label key={id}>
          <input type="checkbox" checked={marcados.includes(id)} onChange={() => alternar(id)} />
          {cor && <i className="ponto" style={{ background: cor }} />}
          {nome}
        </label>
      ))}
    </fieldset>
  );
}

function Indicador({ rotulo, valor, detalhe, alerta }) {
  return (
    <div className={`indicador${alerta ? ' indicador--alerta' : ''}`}>
      <span>{rotulo}</span>
      <strong>{valor}</strong>
      <small>{detalhe}</small>
    </div>
  );
}

export default function App() {
  const [filtros, setFiltros] = useState(FILTROS_INICIAIS);
  const [foco, setFoco] = useState(null);
  const [todaFila, setTodaFila] = useState(false);
  const mudar = (campo) => (valor) => { setFiltros((f) => ({ ...f, [campo]: valor })); setFoco(null); };
  const [reais, setReais] = useState([]);
  const [estadoReais, setEstadoReais] = useState(planilhaLigada() ? 'carregando' : 'desligada');
  const [origem, setOrigem] = useState('todos');

  useEffect(() => {
    if (!planilhaLigada()) return undefined;
    let vivo = true;
    const carregar = () => buscarReais(base.bairros)
      .then((lista) => { if (vivo) { setReais(lista); setEstadoReais('ok'); } })
      .catch(() => { if (vivo) setEstadoReais('erro'); });
    carregar();
    const relogio = setInterval(carregar, 60000); // relato novo aparece em até 1 minuto
    return () => { vivo = false; clearInterval(relogio); };
  }, []);

  const todos = useMemo(() => {
    if (origem === 'reais') return reais;
    if (origem === 'ficticios') return base.relatos;
    return [...reais, ...base.relatos];
  }, [reais, origem]);

  const recorte = useMemo(() => filtrarRecorte(todos, filtros, HOJE), [todos, filtros]);
  const relatos = useMemo(() => filtrar(todos, filtros, HOJE), [todos, filtros]);
  // O gráfico de bairros ignora o filtro de bairro, para dar para comparar e trocar.
  const bairros = useMemo(
    () => porBairro(filtrar(todos, { ...filtros, bairro: '' }, HOJE), base.bairros),
    [todos, filtros],
  );
  const kpi = indicadores(recorte);
  const pendentes = fila(recorte, HOJE);
  const previsao = useMemo(() => prever(base), []);
  const frases = useMemo(() => insights(base), []);
  const maiorRisco = Math.max(1, ...previsao.bairros.map((b) => b.esperado));

  return (
    <>
      <header className="topo">
        <div>
          <p className="marca">AVISA.AÍ</p>
          <h1>Painel da Secretaria · Cotia/SP</h1>
        </div>
        <p className="ficticio">
          {estadoReais === 'desligada' && <><strong>Dados fictícios</strong> Demonstração. Atualizado em {dataBR(HOJE)}.</>}
          {estadoReais === 'carregando' && <><strong>Carregando relatos reais…</strong> Base fictícia já aparece.</>}
          {estadoReais === 'ok' && <><strong>{reais.length} relatos reais</strong> + base fictícia de demonstração. Atualiza a cada minuto.</>}
          {estadoReais === 'erro' && <><strong>Planilha fora do ar</strong> Mostrando só a base fictícia.</>}
        </p>
      </header>

      <main>
        <aside className="cartao lateral" aria-label="Filtros">
          <h2>Filtros</h2>
          {planilhaLigada() && <Filtro rotulo="Origem dos dados" valor={origem} aoMudar={(v) => { setOrigem(v); setFoco(null); }} opcoes={ORIGENS} />}
          <Filtro rotulo="Período" valor={filtros.periodo} aoMudar={mudar('periodo')} opcoes={Object.entries(PERIODOS).reverse()} />
          <Filtro rotulo="Bairro" valor={filtros.bairro} aoMudar={mudar('bairro')} todos="Todos" opcoes={base.bairros.map((b) => [b.nome, b.nome]).sort()} />
          <Filtro rotulo="Situação (mapa e bairros)" valor={filtros.situacao} aoMudar={mudar('situacao')} opcoes={Object.entries(SITUACOES).map(([id, s]) => [id, s.rotulo])} />
          <Escolhas rotulo="Categorias" marcados={filtros.categorias} aoMudar={mudar('categorias')} opcoes={CATEGORIAS.map((c) => [c.id, c.rotulo, c.cor])} />
          <Escolhas rotulo="Gravidade" marcados={filtros.niveis} aoMudar={mudar('niveis')} opcoes={Object.entries(NIVEIS).map(([id, nome]) => [Number(id), nome])} />
          <p className="nota">Nada marcado mostra todas as opções.</p>
          <button type="button" className="botao" onClick={() => { setFiltros(FILTROS_INICIAIS); setFoco(null); }}>Limpar filtros</button>
        </aside>

        <div className="conteudo">
          <div className="indicadores">
            <Indicador rotulo="Relatos recebidos" valor={kpi.recebidos} detalhe={`${kpi.validados} validados (${pct(kpi.validados, kpi.recebidos)})`} />
            <Indicador rotulo="Validados pela IA" valor={pct(kpi.porIA, kpi.validados)} detalhe={`${kpi.validados - kpi.porIA} confirmados por vizinhos`} />
            <Indicador rotulo="Em aberto" valor={kpi.abertos} detalhe={`${kpi.resolvidos} já resolvidos`} />
            <Indicador rotulo="Urgentes em aberto" valor={kpi.urgentes} detalhe="Nível III sem solução" alerta={kpi.urgentes > 0} />
            <Indicador rotulo="Tempo até resolver" valor={kpi.medianaDias === null ? '–' : `${kpi.medianaDias} dias`} detalhe="Mediana dos resolvidos" />
          </div>

          <Mapa relatos={relatos} bairros={base.bairros} foco={foco} />

          <Bairros dados={bairros} selecionado={filtros.bairro} aoEscolher={mudar('bairro')} />

          <section className="cartao">
            <div className="cartao__topo">
              <div>
                <h2>Fila de atendimento</h2>
                <p className="sub">Em aberto no recorte, dos mais graves e antigos para os demais. Não segue o filtro de situação.</p>
              </div>
              {pendentes.length > 8 && (
                <button type="button" className="botao" onClick={() => setTodaFila(!todaFila)}>
                  {todaFila ? 'Mostrar 8' : `Mostrar todos (${pendentes.length})`}
                </button>
              )}
            </div>
            {pendentes.length === 0 ? <p className="vazio">Nenhum relato em aberto com estes filtros.</p> : (
              <div className="rolagem">
                <table>
                  <thead>
                    <tr><th>Protocolo</th><th>Nível</th><th>Categoria</th><th>Bairro</th><th>Situação</th><th className="num">Dias aberto</th><th><span className="oculto">Mapa</span></th></tr>
                  </thead>
                  <tbody>
                    {pendentes.slice(0, todaFila ? undefined : 8).map((r) => (
                      <tr key={r.id} className={foco?.id === r.id ? 'sel' : undefined}>
                        <td className="num-fixo">{r.protocolo}</td>
                        <td><span className={`nivel nivel--${r.nivel}`}>{NIVEIS[r.nivel]}</span></td>
                        <td><i className="ponto" style={{ background: CAT[r.categoria].cor }} />{CAT[r.categoria].rotulo}</td>
                        <td>{r.bairro}</td>
                        <td>{STATUS[r.status]}</td>
                        <td className="num">{r.dias}</td>
                        <td>
                          <button type="button" className="botao botao--mini" onClick={() => setFoco(r)}>Ver no mapa</button>
                          {r.foto && <> <a className="botao botao--mini" href={r.foto} target="_blank" rel="noopener noreferrer">Foto</a></>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <Resolvidos dados={resolvidos(recorte, HOJE)} />

          <div className="grade-fim">
            <section className="cartao">
              <div className="cartao__topo">
                <div>
                  <h2>Previsão de buracos · {nomeMes(previsao.mes)}</h2>
                  <p className="sub">
                    Com {previsao.chuva} mm de chuva previstos (fictício), cerca de <strong>{Math.round(previsao.total)} relatos</strong> na cidade.
                    Não segue os filtros.
                  </p>
                </div>
              </div>
              <div className="rolagem">
                <table>
                  <thead><tr><th>Bairro</th><th>Esperado no mês</th><th>Risco</th></tr></thead>
                  <tbody>
                    {previsao.bairros.map((b) => (
                      <tr key={b.bairro}>
                        <td>{b.bairro}</td>
                        <td>
                          <span className="medidor"><span className="barras__trilho"><i style={{ width: `${(b.esperado / maiorRisco) * 100}%` }} /></span><b>{decimal(b.esperado)}</b></span>
                        </td>
                        <td><span className={`risco risco--${b.risco}`}><span aria-hidden="true">{RISCO[b.risco][0]}</span> {RISCO[b.risco][1]}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="nota">
                Método: reta entre chuva mensal e relatos de buraco (R² = {previsao.r2.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}),
                repartida pela fatia de cada bairro no histórico. É uma estimativa simples, não um modelo validado.
              </p>
            </section>

            <section className="cartao">
              <div className="cartao__topo">
                <div>
                  <h2>3 insights do ano</h2>
                  <p className="sub">Calculados automaticamente dos 12 meses de dados fictícios.</p>
                </div>
              </div>
              <ol className="insights">
                {frases.map((f) => (
                  <li key={f.titulo}>
                    <h3>{f.titulo}</h3>
                    <p>{f.texto}</p>
                    <p className="acao">Sugestão: {f.acao}</p>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          <footer>
            Base simulada para o Hackathon FATEC Cotia. Nenhum número representa a situação real do município.
            Limite do município: IBGE. Localização dos bairros: © colaboradores do OpenStreetMap.
          </footer>
        </div>
      </main>
    </>
  );
}
