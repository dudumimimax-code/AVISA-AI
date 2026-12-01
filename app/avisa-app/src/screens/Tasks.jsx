import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Screen from '../components/Screen';
import Guia from '../components/Guia';
import LevelBadge from '../components/LevelBadge';
import Resolvidos from '../components/Resolvidos';
import { ICONES_CATEGORIA, IconLocal } from '../components/Icons';
import { CORES, LIMITES_COTIA, metros } from '../services/mapaCotia';
import { metrosEntre } from '../services/location';
import { lugarGuardado, nomeDoLugar } from '../services/lugar';
import { CATEGORIAS, CONFIG } from '../config';
import { useApp } from '../state/AppContext';
import { api } from '../services/api';

const ABAS = [
  { id: 'pendentes', rotulo: 'Para confirmar', subtitulo: 'A IA ficou em dúvida nestes relatos. Veja o problema, vá até o local e confirme com uma foto: vale 1 ponto.' },
  { id: 'resolvidos', rotulo: 'Resolvidos', subtitulo: 'Problemas avisados pelos moradores que já foram consertados.' },
];

export const distancia = (m) => (m == null ? '' : m < 1000 ? `${Math.round(m)} m de você` : `${(m / 1000).toFixed(1)} km de você`);

// Uma frase sobre cada problema, quando o relato não traz descrição.
const SOBRE = {
  buraco: 'Buraco no asfalto. Pode danificar carros e motos e causar quedas de quem passa.',
  descarte: 'Lixo ou entulho jogado em local irregular. Atrai bichos e entope bueiros.',
  esgoto: 'Esgoto vazando ou a céu aberto. Mau cheiro e risco à saúde de quem passa.',
  desmatamento: 'Árvores ou mata cortadas sem autorização aparente.',
};

// Cartão da lista: foto do problema, o que é, onde fica, a que distância, uma frase e quantos vizinhos já confirmaram.
// Um caminho só: ver o relato. Confirmar fica no detalhe, depois de entender o problema.
function TaskCard({ relato, centro, temPosicao }) {
  const Icone = ICONES_CATEGORIA[relato.categoria];
  const rotulo = CATEGORIAS.find((c) => c.id === relato.categoria)?.rotulo || 'Relato';
  const temCoord = relato.lat != null && relato.lng != null;
  const [temFoto, setTemFoto] = useState(Boolean(relato.fotoUrl));
  const [lugar, setLugar] = useState(() => relato.endereco || (temCoord ? lugarGuardado(relato.lat, relato.lng) : null));
  useEffect(() => {
    if (lugar || !temCoord) return undefined;
    let vivo = true;
    nomeDoLugar(relato.lat, relato.lng).then((n) => vivo && setLugar(n || 'Cotia'));
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [relato.id]);

  const distM = temCoord && centro ? metrosEntre(centro.lat, centro.lng, relato.lat, relato.lng) : relato.distanciaM;
  const necessarias = relato.confirmacoesNecessarias || 10;
  const feitas = Math.min(relato.confirmacoes || 0, necessarias);
  const destino = `/tasks/${relato.id}`;

  return (
    <li className="tcard" style={{ '--cor': CORES[relato.categoria] || '#185fa5' }}>
      <Link className="tcard__foto" to={destino} state={{ relato }} tabIndex={-1} aria-hidden="true">
        {temFoto ? (
          <img src={relato.fotoUrl} alt="" loading="lazy" onError={() => setTemFoto(false)} />
        ) : (
          <span className="tcard__semfoto">{Icone && <Icone width={56} height={56} />}</span>
        )}
        {distM != null && <span className="tcard__dist">{metros(distM)}</span>}
      </Link>
      <div className="tcard__corpo">
        <div className="tcard__titulo">
          <h2>{rotulo}</h2>
          <LevelBadge nivel={relato.nivel} />
        </div>
        <p className="tcard__lugar">
          <IconLocal width={16} height={16} />
          <span>
            {lugar || 'Buscando o endereço…'}
            {distM != null && <small> · {metros(distM)} {temPosicao ? 'de você' : 'do centro de Cotia'}</small>}
          </span>
        </p>
        <p className="tcard__sobre">{relato.descricao || SOBRE[relato.categoria] || 'Problema relatado por um vizinho.'}</p>
        <div className="tcard__confirma">
          <span className="tcard__barra" aria-hidden="true"><i style={{ width: `${(feitas / necessarias) * 100}%` }} /></span>
          <small>{feitas} de {necessarias} vizinhos confirmaram</small>
        </div>
        <Link className="btn btn--primary" to={destino} state={{ relato }}>Ver relato</Link>
      </div>
    </li>
  );
}

// Guia da primeira visita (components/Guia.jsx)
const GUIA_TASKS = [
  { alvo: '.screen__head', titulo: 'Tasks: ajude a validar relatos', texto: 'Quando a IA fica em dúvida sobre a foto de um relato, ela pede ajuda a quem mora perto. Aqui ficam esses relatos de outros moradores.' },
  { alvo: '.tcard', titulo: 'Vá até o local e confirme', texto: 'Abra o relato, vá até o lugar e tire uma foto nova. Com 10 vizinhos confirmando, o relato segue para a Prefeitura. Cada confirmação vale 1 ponto.' },
  { alvo: '.tabs', titulo: 'Veja o que já foi resolvido', texto: 'Em "Resolvidos" ficam os problemas que os moradores avisaram e a Prefeitura já consertou.' },
];

export default function Tasks() {
  const { usuario } = useApp();
  const [tasks, setTasks] = useState(null);
  const loc = usuario.localizacao;
  const temPosicao = Boolean(loc?.lat) && LIMITES_COTIA.pad(0.12).contains([loc.lat, loc.lng]);
  const centro = temPosicao ? loc : CONFIG.CENTRO_COTIA; // sem GPS (ou fora de Cotia): distância do centro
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
      <Guia id="tasks" passos={GUIA_TASKS} />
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
              <TaskCard key={t.id} relato={t} centro={centro} temPosicao={temPosicao} />
            ))}
          </ul>
        </>
      )}
    </Screen>
  );
}
