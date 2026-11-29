import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Screen from '../components/Screen';
import { IconAlerta, IconArvore, IconBuraco, IconCesta, IconEsgoto, IconIA, IconLixo, IconLocal } from '../components/Icons';
import { api } from '../services/api';
import { CONFIG } from '../config';

// Resumo do dia escrito pelo LLM no painel da prefeitura (dados/dashboard, rota /api/resumo/ultimo).
// Os mesmos 3 insights da Visão geral do painel. Sem painel ou sem IA, a tela mostra os textos de exemplo.
const URL_RESUMO = `${CONFIG.DASHBOARD_URL.replace(/\/?$/, '/')}api/resumo/ultimo`;

function buscarResumoIA() {
  const controle = new AbortController();
  const relogio = setTimeout(() => controle.abort(), 20000);
  return fetch(URL_RESUMO, { signal: controle.signal })
    .then((r) => r.json())
    .then((corpo) => {
      if (corpo.origem !== 'llm' || !corpo.manchete || !Array.isArray(corpo.pontos)) throw new Error(corpo.motivo || 'sem resumo');
      return corpo;
    })
    .finally(() => clearTimeout(relogio));
}

const ICONES = { buraco: IconBuraco, local: IconLocal, alerta: IconAlerta, info: IconIA };
const ICONE_CATEGORIA = { buraco: IconBuraco, descarte: IconLixo, esgoto: IconEsgoto, desmatamento: IconArvore };
const RISCO = { alto: 'Risco alto', medio: 'Risco médio', baixo: 'Atenção' };

// Barras proporcionais ao maior valor, com o número escrito (nunca só a barra).
function Barras({ itens }) {
  const maximo = Math.max(1, ...itens.map((i) => i.total));
  return (
    <div className="barras">
      {itens.map((i, k) => (
        <div key={i.rotulo} className={'dado' + (k === 0 ? ' is-top' : '')}>
          <div className="dado__topo"><span>{i.rotulo}</span><span>{i.total}</span></div>
          <div className="dado__trilho" aria-hidden="true">
            <div className="dado__preen" style={{ width: `${Math.round((i.total / maximo) * 100)}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function RelatorioIA() {
  const navigate = useNavigate();
  const [r, setR] = useState(null);
  const [erro, setErro] = useState(false);
  const [ia, setIa] = useState(null); // resumo escrito pelo LLM no painel
  const [estadoIa, setEstadoIa] = useState('carregando'); // carregando | ok | sem

  useEffect(() => {
    api.obterRelatorioIA().then(setR).catch(() => setErro(true));
    let vivo = true;
    buscarResumoIA()
      .then((resumo) => { if (vivo) { setIa(resumo); setEstadoIa('ok'); } })
      .catch(() => { if (vivo) setEstadoIa('sem'); });
    return () => { vivo = false; };
  }, []);

  // O selo de IA fica só no bloco que a IA escreveu de verdade (as previsões vêm calculadas do painel).
  const hero = r ? (
    <>
      <span className="selo-ia selo-ia--claro"><IconIA />Relatório do painel</span>
      <h1>{r.titulo}</h1>
      <p className="hero__sub">Previsão para {r.previsaoMes || 'o próximo mês'} · a partir dos relatos de {r.periodo}</p>
    </>
  ) : (
    <h1>Relatório de IA</h1>
  );

  return (
    <Screen barra="Relatório de IA" voltar={() => navigate('/blog')} hero={hero}>
      {erro && <div className="erro" role="alert">Não deu para carregar o relatório agora. Volte e tente de novo.</div>}
      {!erro && !r && <p className="vazio" role="status">Carregando…</p>}

      {r && (
        <>
          {r.previsoes.length > 0 && (
            <>
              <h2 className="sub">O que pode acontecer em {r.previsaoMes || 'breve'}</h2>
              <ul className="percepcoes">
                {r.previsoes.map((p) => {
                  const Icone = ICONE_CATEGORIA[p.categoria] || IconAlerta;
                  return (
                    <li key={p.bairro + p.categoria} className={'percepcao previsao' + (p.risco === 'alto' ? ' percepcao--alerta' : '')}>
                      <span className="percepcao__icone"><Icone /></span>
                      <div>
                        <p className="previsao__topo"><b>{p.bairro}</b><span className={'previsao__risco previsao__risco--' + p.risco}>{RISCO[p.risco]}</span></p>
                        <p>{p.texto}</p>
                        {p.dica && <p className="previsao__dica">{p.dica}</p>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          {ia ? (
            <>
              <h2 className="sub">O que a IA percebeu <span className="selo-ia selo-ia--mini"><IconIA />Gerado por IA</span></h2>
              <p className="ia-manchete">{ia.manchete}</p>
              <ul className="percepcoes">
                {ia.pontos.map((p) => (
                  <li key={p.titulo} className="percepcao">
                    <span className="percepcao__icone"><IconIA /></span>
                    <div>
                      <p><b>{p.titulo}</b></p>
                      <p>{p.texto}</p>
                      <p className="previsao__dica">O que fazer: {p.acao}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : r.percepcoes.length > 0 && (
            <>
              <h2 className="sub">
                {estadoIa === 'carregando' ? 'O que a IA percebeu' : 'Leituras de exemplo'}
                {' '}<span className="selo-exemplo">{estadoIa === 'carregando' ? 'Gerando com IA…' : 'Exemplo'}</span>
              </h2>
              <ul className="percepcoes">
                {r.percepcoes.map((p) => {
                  const Icone = ICONES[p.icone] || IconIA;
                  return (
                    <li key={p.texto} className={'percepcao' + (p.alerta ? ' percepcao--alerta' : '')}>
                      <span className="percepcao__icone"><Icone /></span>
                      <p>{p.texto}</p>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          {r.bairros.length > 0 && (
            <>
              <h2 className="sub">Bairros com mais relatos</h2>
              <ol className="ranking">
                {r.bairros.map((b, k) => (
                  <li key={b.nome}>
                    <span className="ranking__pos">{k + 1}</span>
                    <span className="ranking__nome">{b.nome}</span>
                    <span className="servico__qtd">{b.total}</span>
                  </li>
                ))}
              </ol>
            </>
          )}

          {r.categorias.length > 0 && (
            <>
              <h2 className="sub">Relatos por categoria</h2>
              <Barras itens={r.categorias} />
            </>
          )}

          {r.patrocinio && (
            <aside className="card card--premio">
              <span className="patro__icone"><IconCesta /></span>
              <span>
                <span className="patro__rotulo">Patrocinado</span>
                <b>{r.patrocinio}</b>
              </span>
            </aside>
          )}

          <p className="meta">
            Previsão calculada pelo painel da prefeitura (chuva prevista e histórico de cada bairro).
            {ia
              ? ` As leituras foram escritas por IA (${ia.modelo}) a partir dos números do painel; um verificador descarta qualquer número que não veio dos dados.`
              : ' As leituras acima são exemplos escritos pela equipe AVISA.AÍ (o painel com IA não respondeu).'}
            {r.simulado ? ' Dados da base simulada.' : ''}
          </p>
        </>
      )}
    </Screen>
  );
}
