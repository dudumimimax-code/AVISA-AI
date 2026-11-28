import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Screen from '../components/Screen';
import LevelBadge from '../components/LevelBadge';
import { ICONES_CATEGORIA, IconCamera, IconCheck } from '../components/Icons';
import { CATEGORIAS } from '../config';
import { useApp } from '../state/AppContext';
import { api } from '../services/api';

const distancia = (m) => (m == null ? '' : m < 1000 ? `${Math.round(m)} m de você` : `${(m / 1000).toFixed(1)} km de você`);

function TaskCard({ relato, estado, onFoto }) {
  const inputRef = useRef(null);
  const Icone = ICONES_CATEGORIA[relato.categoria];
  const rotulo = CATEGORIAS.find((c) => c.id === relato.categoria)?.rotulo;
  const feito = estado === 'ok';

  return (
    <li className={'task' + (feito ? ' is-done' : '')}>
      <div className="task__icon">{Icone && <Icone width={34} height={34} />}</div>
      <div className="task__info">
        <h2>{rotulo}</h2>
        <p className="meta">{relato.endereco}</p>
        <p className="meta">{distancia(relato.distanciaM)}</p>
        <LevelBadge nivel={relato.nivel} />
        <p className="meta">Confirmações: {relato.confirmacoes}/{relato.confirmacoesNecessarias}</p>
      </div>
      <input ref={inputRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => e.target.files[0] && onFoto(relato, e.target.files[0])} />
      <button
        type="button"
        className={'btn ' + (feito ? 'btn--done' : 'btn--primary')}
        disabled={estado === 'enviando' || feito}
        onClick={() => inputRef.current.click()}
      >
        {feito ? <><IconCheck /> Confirmado</> : estado === 'enviando' ? 'Enviando…' : <><IconCamera /> Confirmar com foto</>}
      </button>
      {estado === 'erro' && <p className="erro" role="alert">Não foi possível enviar. Tente de novo.</p>}
    </li>
  );
}

export default function Tasks() {
  const { usuario, atualizarPontos, aplicarPontos } = useApp();
  const [tasks, setTasks] = useState(null);
  const [estados, setEstados] = useState({});
  const [erro, setErro] = useState('');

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

  async function confirmar(relato, foto) {
    setEstados((s) => ({ ...s, [relato.id]: 'enviando' }));
    try {
      const { pontos } = await api.confirmarRelato({ usuarioId: usuario.id, relatoId: relato.id, foto });
      aplicarPontos(pontos);
      setEstados((s) => ({ ...s, [relato.id]: 'ok' }));
    } catch {
      setEstados((s) => ({ ...s, [relato.id]: 'erro' }));
    }
  }

  return (
    <Screen titulo="Relatos perto de você" subtitulo="Passou por um desses lugares? Tire uma foto nova para confirmar e ganhe 1 ponto.">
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
          <TaskCard key={t.id} relato={t} estado={estados[t.id]} onFoto={confirmar} />
        ))}
      </ul>
    </Screen>
  );
}
