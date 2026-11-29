import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import Screen from '../components/Screen';
import LevelBadge from '../components/LevelBadge';
import { ICONES_CATEGORIA, IconCamera, IconCheck, IconIA, IconLocal } from '../components/Icons';
import { CATEGORIAS, CONFIG } from '../config';
import { useApp } from '../state/AppContext';
import { api } from '../services/api';
import AvisoLocal from '../components/AvisoLocal';
import { foraDoLocal, useMinhaPosicao } from '../services/location';
import { distancia } from './Tasks';

// Rua e bairro a partir do ponto, só para mostrar. Falhou: fica a distância.
async function enderecoDe(lat, lng) {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&zoom=17&lat=${lat}&lon=${lng}`);
    const a = (await r.json()).address || {};
    return [a.road, a.suburb || a.neighbourhood, a.city || a.town].filter(Boolean).join(', ') || null;
  } catch {
    return null;
  }
}

function FotoRelato({ relato }) {
  const [falhou, setFalhou] = useState(false);
  const Icone = ICONES_CATEGORIA[relato.categoria];
  if (relato.fotoUrl && !falhou) {
    return <img className="detalhe-task__foto" src={relato.fotoUrl} alt="Foto do problema enviada pelo vizinho" onError={() => setFalhou(true)} />;
  }
  return <div className="detalhe-task__foto detalhe-task__foto--vazia">{Icone && <Icone width={56} height={56} />}</div>;
}

// Um relato que a IA mandou para os vizinhos: o que é, onde fica, como chegar e, por último, confirmar com foto.
export default function TaskDetalhe() {
  const { id } = useParams();
  const { state } = useLocation();
  const nav = useNavigate();
  const { usuario, aplicarPontos } = useApp();
  const [relato, setRelato] = useState(state?.relato || null);
  const [endereco, setEndereco] = useState(null);
  const [envio, setEnvio] = useState('parado'); // parado | enviando | ok | erro
  const camera = useRef(null);
  const [aviso, setAviso] = useState(false);
  const { posicao, erro: erroLocal, tentarDeNovo } = useMinhaPosicao();

  // Abriu pelo link direto (sem passar pela lista): busca de novo
  useEffect(() => {
    if (relato) return;
    const { lat, lng } = usuario.localizacao || {};
    api.listarTasks({ usuarioId: usuario.id, lat, lng }).then((lista) => setRelato(lista.find((t) => t.id === id) || false));
  }, [id, relato, usuario]);

  useEffect(() => {
    if (relato?.lat != null) enderecoDe(relato.lat, relato.lng).then(setEndereco);
  }, [relato?.lat, relato?.lng]);

  // A câmera só pode abrir direto no toque, por isso a posição é acompanhada desde que a tela abre.
  function pedirFoto() {
    if (temPonto && (!posicao || foraDoLocal(posicao, relato))) setAviso(true);
    else camera.current.click();
  }

  async function confirmar(foto) {
    setEnvio('enviando');
    try {
      const { relato: novo, pontos } = await api.confirmarRelato({ usuarioId: usuario.id, relatoId: relato.id, foto });
      if (pontos) aplicarPontos(pontos);
      setRelato((r) => ({ ...r, confirmacoes: Math.max(r.confirmacoes, novo.confirmacoes) }));
      setEnvio('ok');
    } catch {
      setEnvio('erro');
    }
  }

  if (relato === false) {
    return (
      <Screen barra="Relato" voltar={() => nav('/tasks')} titulo="Relato não encontrado" subtitulo="Ele pode já ter sido confirmado por outros vizinhos.">
        <Link className="btn btn--primary" to="/tasks">Ver outros relatos</Link>
      </Screen>
    );
  }
  if (!relato) {
    return <Screen barra="Relato" voltar={() => nav('/tasks')} titulo="Carregando relato…" />;
  }

  const rotulo = CATEGORIAS.find((c) => c.id === relato.categoria)?.rotulo;
  const necessarias = relato.confirmacoesNecessarias || CONFIG.CONFIRMACOES_NECESSARIAS;
  const feitas = Math.min(relato.confirmacoes, necessarias);
  const temPonto = relato.lat != null && relato.lng != null;
  const rota = temPonto ? `https://www.google.com/maps/dir/?api=1&destination=${relato.lat},${relato.lng}&travelmode=walking` : null;

  return (
    <Screen
      barra="Relato para confirmar"
      voltar={() => nav('/tasks')}
      titulo={rotulo}
      subtitulo={relato.protocolo ? `Protocolo ${relato.protocolo}` : undefined}
      rodape={
        <>
          {envio === 'erro' && <p className="erro" role="alert">Não deu para enviar a foto. Confira a conexão e tente de novo.</p>}
          {envio === 'ok' ? (
            <>
              <p className="ganhou"><IconCheck /> Obrigado! Sua confirmação valeu +{CONFIG.PONTOS_POR_CONFIRMACAO} ponto.</p>
              <Link className="btn btn--ghost" to="/tasks">Ver outros relatos</Link>
            </>
          ) : (
            <>
              <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => e.target.files[0] && confirmar(e.target.files[0])} />
              <button type="button" className="btn btn--primary" disabled={envio === 'enviando'} onClick={pedirFoto}>
                <IconCamera /> {envio === 'enviando' ? 'Enviando…' : 'Estou no local: confirmar com foto'}
              </button>
            </>
          )}
        </>
      }
    >
      <FotoRelato relato={relato} />

      <div className="detalhe-task__linha">
        <LevelBadge nivel={relato.nivel} />
        {relato.distanciaM != null && <span className="meta">{distancia(relato.distanciaM)}</span>}
      </div>

      <section className="detalhe-task__bloco">
        <h2 className="sub">O problema</h2>
        <p className="detalhe-task__ia">
          <IconIA width={20} height={20} />
          <span>{relato.descricao || 'O vizinho relatou este problema, mas a IA ficou em dúvida pela foto. Confira no local.'}</span>
        </p>
      </section>

      {temPonto && (
        <section className="detalhe-task__bloco">
          <h2 className="sub">Como chegar</h2>
          <p className="detalhe-task__onde"><IconLocal width={20} height={20} /><span>{endereco || 'Carregando o endereço…'}</span></p>
          <a className="btn btn--ghost" href={rota} target="_blank" rel="noopener noreferrer">Abrir rota no mapa</a>
        </section>
      )}

      <section className="detalhe-task__bloco">
        <h2 className="sub">Confirmações</h2>
        <p className="meta">{feitas} de {necessarias} vizinhos já confirmaram. Com {necessarias}, o relato segue para a prefeitura.</p>
        <div className="progresso progresso--claro" aria-hidden="true">
          {Array.from({ length: necessarias }, (_, i) => <i key={i} className={i < feitas ? 'on' : ''} />)}
        </div>
      </section>

      <p className="meta">Para confirmar, tire uma foto nova do mesmo problema, de preferência de outro ângulo.</p>

      {aviso && (
        <AvisoLocal
          posicao={posicao}
          erro={erroLocal}
          relato={relato}
          rota={rota}
          tentarDeNovo={tentarDeNovo}
          abrirCamera={() => { setAviso(false); camera.current.click(); }}
          fechar={() => setAviso(false)}
        />
      )}
    </Screen>
  );
}
