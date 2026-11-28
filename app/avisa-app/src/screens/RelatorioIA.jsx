import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Screen from '../components/Screen';
import { IconAlerta, IconBuraco, IconCesta, IconIA, IconLocal } from '../components/Icons';
import { api } from '../services/api';

const ICONES = { buraco: IconBuraco, local: IconLocal, alerta: IconAlerta, info: IconIA };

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

  useEffect(() => {
    api.obterRelatorioIA().then(setR).catch(() => setErro(true));
  }, []);

  const hero = r ? (
    <>
      <span className="selo-ia selo-ia--claro"><IconIA />Gerado por IA</span>
      <h1>{r.titulo}</h1>
      <p className="hero__sub">{r.total} relatos validados · {r.periodo}</p>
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
          <div className="stats">
            <div className="stat"><strong>{r.total}</strong><span>relatos no período</span></div>
            <div className="stat stat--ok"><strong>{r.resolvidos}</strong><span>resolvidos ({r.percentualResolvidos}%)</span></div>
            <div className="stat stat--urgente"><strong>{r.urgentes}</strong><span>urgentes (nível III)</span></div>
            <div className="stat"><strong>{r.emAtendimento}</strong><span>em atendimento agora</span></div>
          </div>

          {r.percepcoes.length > 0 && (
            <>
              <h2 className="sub">O que a IA percebeu</h2>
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

          {r.categorias.length > 0 && (
            <>
              <h2 className="sub">Relatos por categoria</h2>
              <Barras itens={r.categorias} />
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
            Textos gerados por IA a partir dos relatos validados e revisados pela equipe AVISA.AÍ.
            {r.simulado ? ' Dados da base simulada.' : ''}
          </p>
        </>
      )}
    </Screen>
  );
}
