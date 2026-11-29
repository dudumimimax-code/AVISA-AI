import { useCallback, useEffect, useMemo, useState } from 'react';
import base from '../../base_simulada.json';
import modelo from '../../modelo_risco.json';
import { avaliarAbertos } from './preditivo.js';
import { ComoFunciona, SeloRisco } from './Agravamento.jsx';
import {
  CATEGORIAS, FILTROS_INICIAIS, NIVEIS, PERIODOS, SITUACOES, STATUS,
  fila, filtrar, filtrarRecorte, indicadores, insights, porBairro, prever, resolvidos,
} from './analise.js';
import Mapa from './Mapa.jsx';
import { buscarReais, planilhaLigada } from './reais.js';
import Resolvidos from './Resolvidos.jsx';
import Detalhe from './Detalhe.jsx';
import Recentes from './Recentes.jsx';
import Recusados from './Recusados.jsx';
import { dataBR, pct } from './formato.js';
import { Bairros, nomeMes } from './Graficos.jsx';

// Com relatos reais, "hoje" é hoje de verdade (a base fictícia termina em gerado_para).
const HOJE_REAL = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10); // Brasília
const HOJE = planilhaLigada() && HOJE_REAL > base.gerado_para ? HOJE_REAL : base.gerado_para;
// Relatos fictícios trazem uma foto de exemplo (dados/dashboard/public/fotos), para a ficha não ficar vazia.
const FICTICIOS = base.relatos.map((r) => ({ ...r, fotoLocal: r.foto_exemplo || null }));
const ORIGENS = [['reais', 'Reais'], ['todos', 'Reais + fictícios'], ['ficticios', 'Fictícios']];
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
  const [ordem, setOrdem] = useState('risco'); // 'risco' (previsão de agravamento) | 'gravidade' (nível e antiguidade)
  const mudar = (campo) => (valor) => { setFiltros((f) => ({ ...f, [campo]: valor })); setFoco(null); };
  const [reais, setReais] = useState([]);
  const [estadoReais, setEstadoReais] = useState(planilhaLigada() ? 'carregando' : 'desligada');
  const [origem, setOrigem] = useState('todos');
  const [aberto, setAberto] = useState(null); // relato mostrado na ficha
  const [aba, setAba] = useState('painel'); // 'painel' | 'recusados'
  const abrir = useCallback((r) => setAberto(r), []);
  const trocarOrigem = (v) => { setOrigem(v); setFoco(null); };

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
    if (origem === 'ficticios') return FICTICIOS;
    return [...reais, ...FICTICIOS];
  }, [reais, origem]);

  const recorte = useMemo(() => filtrarRecorte(todos, filtros, HOJE), [todos, filtros]);
  const relatos = useMemo(() => filtrar(todos, filtros, HOJE), [todos, filtros]);
  // O gráfico de bairros ignora o filtro de bairro, para dar para comparar e trocar.
  const bairros = useMemo(
    () => porBairro(filtrar(todos, { ...filtros, bairro: '' }, HOJE), base.bairros),
    [todos, filtros],
  );
  const kpi = indicadores(recorte);
  // Previsão de agravamento de todos os relatos em aberto (não depende dos filtros, só da origem).
  const riscos = useMemo(
    () => avaliarAbertos(fila(todos, HOJE), todos, modelo, HOJE, base.chuva_mensal, base.previsao_chuva.chuva_mm),
    [todos],
  );
  const chance = (r) => riscos.get(r.id)?.f180 ?? 0;
  const pendentes = ordem === 'risco'
    ? fila(recorte, HOJE).sort((a, b) => chance(b) - chance(a) || b.nivel - a.nivel)
    : fila(recorte, HOJE);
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
        <div className="origem" role="tablist" aria-label="Seções do painel">
          {[['painel', 'Painel'], ['recusados', 'Recusados pela IA']].map(([id, nome]) => (
            <button key={id} type="button" role="tab" aria-selected={aba === id} aria-pressed={aba === id} onClick={() => setAba(id)}>{nome}</button>
          ))}
        </div>
        {planilhaLigada() && (
          <div className="origem" role="group" aria-label="Origem dos dados">
            {ORIGENS.map(([id, nome]) => (
              <button key={id} type="button" aria-pressed={origem === id} onClick={() => trocarOrigem(id)}>
                {nome}{id === 'reais' && estadoReais === 'ok' ? ` (${reais.length})` : ''}
              </button>
            ))}
          </div>
        )}
        {/* Com a planilha no ar, o botão de origem já diz tudo. O aviso fica só quando não há dados reais. */}
        {(estadoReais === 'desligada' || estadoReais === 'erro') && (
          <p className="ficticio">
            {estadoReais === 'desligada' && <><strong>Dados fictícios</strong> Demonstração. Atualizado em {dataBR(HOJE)}.</>}
            {estadoReais === 'erro' && <><strong>Planilha fora do ar</strong> Mostrando só a base fictícia.</>}
          </p>
        )}
      </header>

      {aba === 'recusados' ? (
        <main className="main--unico">
          <Recusados relatos={todos.filter((r) => r.status === 'rejeitado')} aoEscolher={abrir} />
          {aberto && <Detalhe r={aberto} risco={riscos.get(aberto.id)} aoFechar={() => setAberto(null)} />}
        </main>
      ) : (
      <main>
        <aside className="cartao lateral" aria-label="Filtros">
          <h2>Filtros</h2>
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
            <Indicador rotulo="Em aberto" valor={kpi.abertos} detalhe={`${kpi.resolvidos} já resolvidos`} />
            <Indicador rotulo="Urgentes em aberto" valor={kpi.urgentes} detalhe="Nível III sem solução" alerta={kpi.urgentes > 0} />
          </div>

          <Mapa relatos={relatos} bairros={base.bairros} foco={foco} aoEscolher={abrir} previsao={previsao} riscos={riscos} />

          {planilhaLigada() && origem !== 'ficticios' && <Recentes relatos={recorte.filter((r) => r.real)} aoEscolher={abrir} aoFocar={setFoco} focoId={foco?.id} />}

          <Bairros dados={bairros} selecionado={filtros.bairro} aoEscolher={mudar('bairro')} />

          <section className="cartao">
            <div className="cartao__topo">
              <div>
                <h2>Fila de atendimento</h2>
                <p className="sub">
                  {ordem === 'risco'
                    ? 'Em aberto no recorte, pela chance de agravar em 6 meses (previsão). Não segue o filtro de situação.'
                    : 'Em aberto no recorte, dos mais graves e antigos para os demais. Não segue o filtro de situação.'}
                </p>
              </div>
              <div className="alternar" role="group" aria-label="Ordem da fila">
                {[['risco', 'Risco de agravar'], ['gravidade', 'Gravidade']].map(([id, nome]) => (
                  <button key={id} type="button" aria-pressed={ordem === id} onClick={() => setOrdem(id)}>{nome}</button>
                ))}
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
                    <tr><th>Protocolo</th><th>Nível</th><th>Agravar em 6 meses</th><th>Categoria</th><th>Bairro</th><th>Situação</th><th className="num">Dias aberto</th><th><span className="oculto">Mapa</span></th></tr>
                  </thead>
                  <tbody>
                    {pendentes.slice(0, todaFila ? undefined : 8).map((r) => (
                      <tr key={r.id} className={foco?.id === r.id ? 'sel' : undefined}>
                        <td className="num-fixo">{r.protocolo}</td>
                        <td><span className={`nivel nivel--${r.nivel}`}>{NIVEIS[r.nivel]}</span></td>
                        <td><SeloRisco a={riscos.get(r.id)} /></td>
                        <td><i className="ponto" style={{ background: CAT[r.categoria].cor }} />{CAT[r.categoria].rotulo}</td>
                        <td>{r.bairro}</td>
                        <td>{STATUS[r.status]}</td>
                        <td className="num">{r.dias}</td>
                        <td>
                          <button type="button" className="botao botao--mini" onClick={() => setFoco(r)}>Ver no mapa</button>
                           <button type="button" className="botao botao--mini" onClick={() => abrir(r)}>Ver relato</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <ComoFunciona modelo={modelo} riscos={riscos} />

          <Resolvidos dados={resolvidos(recorte, HOJE)} />

          <div className="grade-fim">
            <section className="cartao" id="previsao">
              <div className="cartao__topo">
                <div>
                  <h2>Onde os problemas vão surgir · {nomeMes(previsao.mes)}</h2>
                  <p className="sub">
                    Com {previsao.chuva} mm de chuva previstos (fictício), cerca de <strong>{Math.round(previsao.total)} relatos</strong> na cidade.
                    Não segue os filtros. No mapa, use o botão Previsão.
                  </p>
                </div>
              </div>
              <ul className="previsao-categorias">
                {previsao.categorias.map((c) => (
                  <li key={c.id}><i className="ponto" style={{ background: c.cor }} />{c.rotulo}: <b>{decimal(c.total)}</b> <small>({c.motivo})</small></li>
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
                          <span className="medidor"><span className="barras__trilho"><i style={{ width: `${(b.esperado / maiorRisco) * 100}%` }} /></span><b>{decimal(b.esperado)}</b></span>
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
              <p className="nota">
                Método: buraco e esgoto seguem uma reta entre chuva do mês e relatos (R² {previsao.categorias.filter((c) => c.r2 != null).map((c) => `${c.rotulo.toLowerCase()} ${c.r2.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}`).join(', ')});
                desmatamento segue a época do ano; descarte, a média dos últimos 3 meses. O total é repartido pela fatia de cada bairro no histórico.
                Os alertas somam o problema ao clima do mês. É uma estimativa simples, não um modelo validado.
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

          {aberto && <Detalhe r={aberto} risco={riscos.get(aberto.id)} aoFechar={() => setAberto(null)} />}

          <footer>
            Base simulada para o Hackathon FATEC Cotia. Nenhum número representa a situação real do município.
            Limite do município: IBGE. Localização dos bairros: © colaboradores do OpenStreetMap.
          </footer>
        </div>
      </main>
      )}
    </>
  );
}
