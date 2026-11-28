import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Screen from '../components/Screen';
import LevelBadge from '../components/LevelBadge';
import Resolvidos from '../components/Resolvidos';
import { ICONES_CATEGORIA, IconCamera, IconCheck } from '../components/Icons';
import { CATEGORIAS } from '../config';
import { useApp } from '../state/AppContext';
import { api } from '../services/api';

const ABAS = [
  { id: 'pendentes', rotulo: 'Para confirmar', subtitulo: 'Passou por um desses lugares? Tire uma foto nova para confirmar e ganhe 1 ponto.' },
  { id: 'resolvidos', rotulo: 'Resolvidos', subtitulo: 'Problemas avisados pelos moradores que já foram consertados.' },
];

const distancia =(m) => (m == null ? '' : m < 1000 ? `${Math.round(m)} m de você` : `${(m / 1000).toFixed(1)} km de você`);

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

  async function confirmar(relato, foto) {
    setEstados((s) => ({ ...s, [relato.id]: 'enviando' }));
    try {
      const { relato: novo, pontos } = await api.confirmarRelato({ usuarioId: usuario.id, relatoId: relato.id, foto });
      if (pontos) aplicarPontos(pontos);
      // atualiza só o que muda: a resposta do backend pode não repetir endereço e distância
      setTasks((lista) =>
        lista.map((t) =>
          t.id === relato.id
            ? { ...t, confirmacoes: Math.max(t.confirmacoes, novo.confirmacoes), status: novo.status }
            : t
        )
      );
      setEstados((s) => ({ ...s, [relato.id]: 'ok' }));
    } catch {
      setEstados((s) => ({ ...s, [relato.id]: 'erro' }));
    }
  }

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
              <TaskCard key={t.id} relato={t} estado={estados[t.id]} onFoto={confirmar} />
            ))}
          </ul>
        </>
      )}
    </Screen>
  );
}
