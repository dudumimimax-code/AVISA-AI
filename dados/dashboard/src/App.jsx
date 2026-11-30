import { useCallback, useEffect, useMemo, useState } from 'react';
import base from '../../base_simulada.json';
import modelo from '../../modelo_risco.json';
import { CUSTOS_REFERENCIA, avaliarAbertos, economia, economiaTotal } from './preditivo.js';
import {
  CATEGORIAS, FILTROS_INICIAIS, NIVEIS, PERIODOS, SITUACOES,
  fila, filtrar, filtrarRecorte, fluxoMensal, funil, indicadores, insights, porBairro, porCategoriaNivel, porMes, prever,
  resolvidos, tendencia,
} from './analise.js';
import { buscarReais, planilhaLigada } from './reais.js';
import Detalhe from './Detalhe.jsx';
import Recusados from './Recusados.jsx';
import { dataBR } from './formato.js';
import VisaoGeral from './paginas/VisaoGeral.jsx';
import { montarFatos } from './resumo.js';
import PaginaMapa from './paginas/PaginaMapa.jsx';
import Prioridades from './paginas/Prioridades.jsx';

// Com relatos reais, "hoje" é hoje de verdade (a base fictícia termina em gerado_para).
const HOJE_REAL = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10); // Brasília
const HOJE = planilhaLigada() && HOJE_REAL > base.gerado_para ? HOJE_REAL : base.gerado_para;
// Relatos fictícios trazem uma foto de exemplo (dados/dashboard/public/fotos), para a ficha não ficar vazia.
const FICTICIOS = base.relatos.map((r) => ({ ...r, fotoLocal: r.foto_exemplo || null }));
const ORIGENS = [['reais', 'Reais'], ['todos', 'Reais + fictícios'], ['ficticios', 'Fictícios']];

// Páginas do painel. Cada uma tem endereço próprio (#/mapa, #/visao...), para abrir direto no pitch.
// A primeira é a página inicial (sem endereço): o mapa.
const PAGINAS = [
  { id: 'mapa', nome: 'Mapa', pergunta: 'Onde está e onde vai estar' },
  { id: 'visao', nome: 'Visão geral', pergunta: 'O que aconteceu' },
  { id: 'prioridades', nome: 'Prioridades', pergunta: 'O que fazer primeiro' },
  { id: 'recusados', nome: 'Recusados pela IA', pergunta: 'Controle da IA no piloto' },
];
const paginaDoEndereco = () => {
  const id = window.location.hash.replace(/^#\/?/, '');
  return PAGINAS.some((p) => p.id === id) ? id : PAGINAS[0].id;
};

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

export default function App() {
  const [pagina, setPagina] = useState(paginaDoEndereco);
  const [filtros, setFiltros] = useState(FILTROS_INICIAIS);
  const [foco, setFoco] = useState(null);
  const [ordem, setOrdem] = useState('risco'); // 'risco' (previsão) | 'economia' (custo evitado) | 'gravidade' (nível e antiguidade)
  const [custos, setCustos] = useState(CUSTOS_REFERENCIA); // premissas de custo, editáveis em Prioridades
  const mudar = (campo) => (valor) => { setFiltros((f) => ({ ...f, [campo]: valor })); setFoco(null); };
  const [reais, setReais] = useState([]);
  const [estadoReais, setEstadoReais] = useState(planilhaLigada() ? 'carregando' : 'desligada');
  const [origem, setOrigem] = useState('todos');
  const [aberto, setAberto] = useState(null); // relato mostrado na ficha
  const abrir = useCallback((r) => setAberto(r), []);
  const trocarOrigem = (v) => { setOrigem(v); setFoco(null); };

  // Troca de página pelo endereço (botão voltar do navegador também funciona).
  useEffect(() => {
    const aoMudar = () => setPagina(paginaDoEndereco());
    window.addEventListener('hashchange', aoMudar);
    return () => window.removeEventListener('hashchange', aoMudar);
  }, []);
  const irPara = (id) => {
    if (window.location.hash !== `#/${id}`) window.location.hash = `/${id}`;
    setPagina(id);
    window.scrollTo({ top: 0 });
  };

  useEffect(() => {
    if (!planilhaLigada()) return undefined;
    let vivo = true;
    const carregar = () => buscarReais(base.bairros)
      .then((lista) => { if (vivo) { setReais(lista); setEstadoReais('ok'); } })
      .catch(() => { if (vivo) setEstadoReais('erro'); });
    carregar();
    const relogio = setInterval(carregar, 20000); // relato novo ou confirmação aparece em até 20 s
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
  // A evolução mensal mostra a série inteira: aplica os filtros, menos o período.
  const serie = useMemo(
    () => porMes(filtrarRecorte(todos, { ...filtros, periodo: '100000' }, HOJE), base.chuva_mensal),
    [todos, filtros],
  );
  // Previsão de agravamento de todos os relatos em aberto (não depende dos filtros, só da origem).
  const riscos = useMemo(
    () => avaliarAbertos(fila(todos, HOJE), todos, modelo, HOJE, base.chuva_mensal, base.previsao_chuva.chuva_mm, base.bairros),
    [todos],
  );
  const chance = (r) => riscos.get(r.id)?.f180 ?? 0;
  const valor = (r) => economia(r.categoria, chance(r), custos);
  const ORDENAR = {
    risco: (a, b) => chance(b) - chance(a) || b.nivel - a.nivel,
    economia: (a, b) => valor(b) - valor(a) || chance(b) - chance(a),
  };
  const emAberto = fila(recorte, HOJE);
  const pendentes = ORDENAR[ordem] ? [...emAberto].sort(ORDENAR[ordem]) : emAberto;
  // A série de entradas × saídas usa os filtros, menos o período (como a evolução mensal).
  const fluxo = useMemo(
    () => fluxoMensal(filtrarRecorte(todos, { ...filtros, periodo: '100000' }, HOJE), base.chuva_mensal, HOJE),
    [todos, filtros],
  );
  const previsao = useMemo(() => prever(base), []);
  const frases = useMemo(() => insights(base), []);
  // Fatos da cidade inteira para o Resumo do dia (não seguem os filtros: um pedido só ao LLM).
  const fatos = useMemo(
    () => montarFatos({ todos, base, hoje: HOJE, riscos, custos, previsao, frases }),
    [todos, riscos, custos, previsao, frases],
  );
  const verNoMapa = (r) => { setFoco(r); irPara('mapa'); };

  const atual = PAGINAS.find((p) => p.id === pagina);
  const comFiltros = pagina !== 'recusados';

  return (
    <>
      <header className="topo">
        <div>
          <p className="marca">AVISA.AÍ</p>
          <h1>Painel da Secretaria · Cotia/SP</h1>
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

      <nav className="abas" aria-label="Páginas do painel">
        <div className="abas__lista">
          {PAGINAS.map((p) => (
            <a key={p.id} href={`#/${p.id}`} aria-current={pagina === p.id ? 'page' : undefined}
              onClick={(e) => { e.preventDefault(); irPara(p.id); }}>
              {p.nome}
            </a>
          ))}
        </div>
      </nav>

      <main className={comFiltros ? `pagina pagina--${pagina}` : 'main--unico'}>
        {comFiltros && (
          <aside className="cartao lateral" aria-label="Filtros">
            <h2>Filtros</h2>
            <Filtro rotulo="Período" valor={filtros.periodo} aoMudar={mudar('periodo')} opcoes={Object.entries(PERIODOS).reverse()} />
            <Filtro rotulo="Bairro" valor={filtros.bairro} aoMudar={mudar('bairro')} todos="Todos" opcoes={base.bairros.map((b) => [b.nome, b.nome]).sort()} />
            {pagina !== 'prioridades' && (
              <Filtro rotulo="Situação (mapa e bairros)" valor={filtros.situacao} aoMudar={mudar('situacao')} opcoes={Object.entries(SITUACOES).map(([id, s]) => [id, s.rotulo])} />
            )}
            <Escolhas rotulo="Categorias" marcados={filtros.categorias} aoMudar={mudar('categorias')} opcoes={CATEGORIAS.map((c) => [c.id, c.rotulo, c.cor])} />
            <Escolhas rotulo="Gravidade" marcados={filtros.niveis} aoMudar={mudar('niveis')} opcoes={Object.entries(NIVEIS).map(([id, nome]) => [Number(id), nome])} />
            <p className="nota">Nada marcado = todos. Vale para todas as páginas.</p>
            <button type="button" className="botao" onClick={() => { setFiltros(FILTROS_INICIAIS); setFoco(null); }}>Limpar filtros</button>
          </aside>
        )}

        <div className="conteudo">
          <div className="pagina__titulo">
            <h2>{atual.nome}</h2>
            <p>{atual.pergunta}</p>
          </div>

          {pagina === 'visao' && (
            <VisaoGeral
              kpi={indicadores(recorte)}
              tendencia={tendencia(todos, filtros, HOJE)}
              serie={serie}
              fluxo={fluxo}
              funil={funil(recorte)}
              economia={{ total: economiaTotal(emAberto, riscos, custos), quantidade: emAberto.length }}
              fatos={fatos}
              aoIrPrioridades={() => irPara('prioridades')}
              grupos={porCategoriaNivel(recorte)}
              bairros={bairros}
              bairroSelecionado={filtros.bairro}
              aoEscolherBairro={mudar('bairro')}
              resolvidos={resolvidos(recorte, HOJE)}
              frases={frases}
            />
          )}
          {pagina === 'mapa' && (
            <PaginaMapa
              relatos={relatos}
              bairros={base.bairros}
              foco={foco}
              aoEscolher={abrir}
              aoFocar={setFoco}
              previsao={previsao}
              riscos={riscos}
              recentes={planilhaLigada() && origem !== 'ficticios' ? recorte.filter((r) => r.real) : null}
            />
          )}
          {pagina === 'prioridades' && (
            <Prioridades
              pendentes={pendentes}
              riscos={riscos}
              modelo={modelo}
              ordem={ordem}
              aoMudarOrdem={setOrdem}
              aoAbrir={abrir}
              aoVerNoMapa={verNoMapa}
              custos={custos}
              aoMudarCustos={setCustos}
            />
          )}
          {pagina === 'recusados' && <Recusados relatos={todos.filter((r) => r.status === 'rejeitado')} aoEscolher={abrir} />}

          <footer>
            Base simulada para o Hackathon FATEC Cotia. Nenhum número representa a situação real do município.
            Limite do município: IBGE. Localização dos bairros: © colaboradores do OpenStreetMap.
          </footer>
        </div>
      </main>

      {aberto && <Detalhe r={aberto} risco={riscos.get(aberto.id)} aoFechar={() => setAberto(null)} />}
    </>
  );
}
