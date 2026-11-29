import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Screen from '../components/Screen';
import LevelBadge from '../components/LevelBadge';
import Resolvidos from '../components/Resolvidos';
import { ICONES_CATEGORIA } from '../components/Icons';
import { CATEGORIAS } from '../config';
import { useApp } from '../state/AppContext';
import { api } from '../services/api';

const ABAS = [
  { id: 'pendentes', rotulo: 'Para confirmar', subtitulo: 'A IA ficou em dúvida nestes relatos. Veja o problema, vá até o local e confirme com uma foto: vale 1 ponto.' },
  { id: 'resolvidos', rotulo: 'Resolvidos', subtitulo: 'Problemas avisados pelos moradores que já foram consertados.' },
];

export const distancia = (m) => (m == null ? '' : m < 1000 ? `${Math.round(m)} m de você` : `${(m / 1000).toFixed(1)} km de você`);

// Na lista, só o essencial e um caminho: ver o relato. Confirmar fica no detalhe, depois de entender o problema.
function TaskCard({ relato }) {
  const Icone = ICONES_CATEGORIA[relato.categoria];
  const rotulo = CATEGORIAS.find((c) => c.id === relato.categoria)?.rotulo;
  const necessarias = relato.confirmacoesNecessarias;
  return (
    <li className="task">
      <div className="task__icon">{Icone && <Icone width={34} height={34} />}</div>
      <div className="task__info">
        <h2>{rotulo}</h2>
        <p className="meta">{distancia(relato.distanciaM) || relato.endereco}</p>
        <LevelBadge nivel={relato.nivel} />
        <p className="meta">{relato.confirmacoes} de {necessarias} vizinhos confirmaram</p>
      </div>
      <Link className="btn btn--primary" to={`/tasks/${relato.id}`} state={{ relato }}>Ver relato</Link>
    </li>
  );
}

export default function Tasks() {
  const { usuario } = useApp();
  const [tasks, setTasks] = useState(null);
  const [erro, setErro] = useState('');
  // a aba vem do endereço, para o início poder abrir direto em "Resolvidos"
  const [params, setParams] = useSearchParams();
  const aba = params.get('aba') === 'resolvidos' ? 'resolvidos' : 'pendentes';
  const setAba = (id) => setParams(id === 'resolvidos' ? { aba: id } : {}, { replace: true });

  const carregar = useCallback(async () => {
    setErro('');
    try {
      const { lat, lng } = usuario.localizacao || {};
      setTasks(await api.listarTasks({ usuarioId: usuario.id, lat, lng }));
    } catch (e) {
      setErro(e.message || 'Não foi possível carregar as tasks.');
      setTasks([]);
    }
  }, [usuario]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  return (
    <Screen titulo="Relatos perto de você" subtitulo={ABAS.find((a) => a.id === aba).subtitulo}>
      <div className="tabs" role="tablist" aria-label="Situação dos relatos">
        {ABAS.map((a) => (
          <button
            key={a.id}
            type="button"
            role="tab"
            aria-selected={aba === a.id}
            className={'tab' + (aba === a.id ? ' is-active' : '')}
            onClick={() => setAba(a.id)}
          >
            {a.rotulo}
          </button>
        ))}
      </div>
      {aba === 'resolvidos' ? (
        <Resolvidos />
      ) : (
        <>
          {tasks === null && <p className="vazio">Procurando relatos por perto…</p>}
          {erro && (
            <p className="erro" role="alert">
              {erro} <button className="link" onClick={carregar}>Tentar de novo</button>
            </p>
          )}
          {tasks && tasks.length === 0 && !erro && (
            <div className="vazio">
              <p>Nenhum relato esperando confirmação por perto.</p>
              <Link className="btn btn--primary" to="/relatar">Relatar um problema</Link>
            </div>
          )}
          <ul className="tasks">
            {tasks?.map((t) => (
              <TaskCard key={t.id} relato={t} />
            ))}
          </ul>
        </>
      )}
    </Screen>
  );
}
