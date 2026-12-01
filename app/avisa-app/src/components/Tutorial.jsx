import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import { useApp } from '../state/AppContext';
import { CONFIG } from '../config';
import { api } from '../services/api';
import { RAIO_PERTO_M, SITUACAO, ordenarPorDistancia } from '../services/perto';
import { CORES, LIMITES_COTIA, ROTULO, destacarCotia, fundoCinza, metros } from '../services/mapaCotia';
import { IconCamera, IconCesta, IconLocal } from './Icons';

// Boas-vindas: uma vez por aparelho, logo depois da abertura, no mesmo azul dela. Não é tutorial:
// 1. uma frase sobre o app, que já pede o GPS (o pedido do navegador sai do toque no botão)
// 2. o gancho: um mini-mapa onde os relatos perto da pessoa vão "pingando" um a um, com o número subindo junto.
//    Relatos reais (planilha) + os de exemplo enquanto for protótipo; com VITE_RELATOS_EXEMPLO=false, só os reais.
const PINGS_MAXIMO = 12; // no mapa; o número conta todos
const INTERVALO_PING_MS = 420;
const ESPERA_REAIS_MS = 2500; // planilha lenta (Render acordando): segue com o que tiver

function MiniMapa({ centro, temPosicao, relatos, aoPingar }) {
  const caixa = useRef(null);

  useEffect(() => {
    const m = L.map(caixa.current, {
      zoomControl: false,
      dragging: false,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      touchZoom: false,
      boxZoom: false,
      keyboard: false,
      maxBounds: LIMITES_COTIA.pad(0.12),
    });
    // enquadra os 2 km antes de desenhar (o círculo só calcula os próprios limites com o mapa já posicionado)
    m.fitBounds(L.latLng(centro.lat, centro.lng).toBounds(RAIO_PERTO_M * 2), { padding: [12, 12] });
    L.circle([centro.lat, centro.lng], {
      radius: RAIO_PERTO_M, color: '#ef9f27', weight: 2, dashArray: '6 6', fillColor: '#ef9f27', fillOpacity: 0.06, interactive: false,
    }).addTo(m);
    fundoCinza(m);
    destacarCotia(m);
    if (temPosicao) {
      L.marker([centro.lat, centro.lng], {
        icon: L.divIcon({ className: '', html: '<span class="voce"><i></i></span>', iconSize: [22, 22] }),
        interactive: false,
        zIndexOffset: 1000,
      }).addTo(m);
    }

    // os pings caem um por um, do mais perto ao mais longe
    const timers = relatos.slice(0, PINGS_MAXIMO).map((r, i) =>
      setTimeout(() => {
        L.marker([r.lat, r.lng], {
          icon: L.divIcon({
            className: '',
            html: `<span class="ping" style="--cor:${CORES[r.categoria] || '#185fa5'}"><i></i></span>`,
            iconSize: [26, 26],
          }),
          keyboard: false,
        })
          .bindPopup(
            `<b>${ROTULO[r.categoria] || 'Relato'} · ${metros(r.distancia)}</b><br>${SITUACAO[r.status] || ''}` +
              `<br><small>${r.real ? 'Relato real' : `${r.bairro} · exemplo`}</small>`,
            { closeButton: false }
          )
          .addTo(m);
        aoPingar(i + 1);
      }, 600 + i * INTERVALO_PING_MS)
    );
    return () => {
      timers.forEach(clearTimeout);
      m.remove();
    };
    // monta uma vez por tela: a lista já chega pronta
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={caixa} className="tutorial__mapa" role="region" aria-label="Mapa dos relatos perto de você" />;
}

export default function Tutorial() {
  const { usuario, aberturaPronta, tutorialFeito, concluirTutorial, pedirGps, recusarGps } = useApp();
  const nav = useNavigate();
  const [gpsEstado, setGpsEstado] = useState('parado'); // parado | buscando | ok | sem
  const [reais, setReais] = useState(null); // null = ainda buscando
  const [pingados, setPingados] = useState(0);

  const respondeu = gpsEstado === 'ok' || gpsEstado === 'sem';
  const temPosicao = gpsEstado === 'ok' && Boolean(usuario.localizacao?.lat);
  const centro = temPosicao ? usuario.localizacao : CONFIG.CENTRO_COTIA;

  // relatos reais perto (os que aguardam vizinhos, da planilha), com tempo máximo de espera
  useEffect(() => {
    if (!respondeu) return undefined;
    let vivo = true;
    const desistir = setTimeout(() => vivo && setReais((r) => r ?? []), ESPERA_REAIS_MS);
    api
      .listarTasks({ usuarioId: usuario.id, lat: centro.lat, lng: centro.lng })
      .then((lista) => vivo && setReais(lista.filter((t) => t.lat != null && t.lng != null).map((t) => ({ ...t, status: 'aguardando', real: true }))))
      .catch(() => vivo && setReais([]));
    return () => {
      vivo = false;
      clearTimeout(desistir);
    };
  }, [respondeu, usuario.id, centro.lat, centro.lng]);

  const perto = useMemo(
    () => (reais ? ordenarPorDistancia(centro, reais).filter((r) => r.distancia <= RAIO_PERTO_M) : []),
    [reais, centro]
  );

  if (!aberturaPronta || tutorialFeito) return null;

  const ir = (rota) => {
    concluirTutorial();
    nav(rota);
  };

  const ativarGps = async () => {
    setGpsEstado('buscando');
    try {
      await pedirGps();
      setGpsEstado('ok');
    } catch {
      setGpsEstado('sem');
    }
  };

  const semGps = () => {
    recusarGps();
    setGpsEstado('sem');
  };

  if (!respondeu) {
    return (
      <div className="tutorial" role="dialog" aria-modal="true" aria-label="Boas-vindas ao AVISA.AÍ">
        <div className="tutorial__topo"><span className="tutorial__marca">AVISA<b>.</b>AÍ</span></div>
        <div className="tutorial__corpo" key="gps">
          <span className="tutorial__icone"><IconLocal width={44} height={44} /></span>
          <h1>Viu um problema na cidade? Avisa aí.</h1>
          <p>
            O AVISA.AÍ ajuda a Prefeitura de Cotia a encontrar problemas ambientais no município.
            Com o GPS, mostramos o que está acontecendo perto de você e onde cada problema está.
          </p>
        </div>
        <div className="tutorial__rodape">
          <button type="button" className="tutorial__btn" onClick={ativarGps} disabled={gpsEstado === 'buscando'}>
            {gpsEstado === 'buscando' ? 'Procurando você…' : 'Ativar GPS'}
          </button>
          <button type="button" className="tutorial__link" onClick={semGps} disabled={gpsEstado === 'buscando'}>Agora não</button>
        </div>
      </div>
    );
  }

  const carregando = reais === null;
  const nenhum = !carregando && perto.length === 0;
  const terminouPings = pingados >= Math.min(perto.length, PINGS_MAXIMO);
  const precisam = perto.filter((r) => r.status === 'aguardando').length;
  const onde = temPosicao ? 'de você' : 'do centro de Cotia';

  return (
    <div className="tutorial tutorial--mapa" role="dialog" aria-modal="true" aria-label="Relatos perto de você">
      <div className="tutorial__topo"><span className="tutorial__marca">AVISA<b>.</b>AÍ</span></div>
      <div className="tutorial__corpo" key="perto">
        {carregando ? (
          <div className="tutorial__mapa tutorial__mapa--carregando" aria-label="Procurando relatos perto">Procurando relatos perto {onde}…</div>
        ) : (
          <MiniMapa centro={centro} temPosicao={temPosicao} relatos={perto} aoPingar={setPingados} />
        )}

        {nenhum ? (
          <>
            <h1>Não encontramos nenhum relato perto {onde}.</h1>
            <p>Que bom! Quer relatar alguma coisa?</p>
          </>
        ) : (
          <>
            <div className="tutorial__contagem" aria-live="polite">
              <span className="tutorial__numero" key={terminouPings ? perto.length : pingados}>
                {terminouPings ? perto.length : pingados}
              </span>
              <h1>{perto.length === 1 ? 'relato aberto' : 'relatos abertos'} a até 2 km {onde}</h1>
            </div>
            <p className={'tutorial__sub' + (terminouPings && !carregando ? ' is-on' : '')}>
              {precisam
                ? `${precisam} ${precisam === 1 ? 'precisa' : 'precisam'} de vizinhos para confirmar. Toque nos pontos para ver.`
                : 'Toque nos pontos para ver o que já foi avisado.'}
            </p>
          </>
        )}
        {!nenhum && (
          <p className="tutorial__premio">
            <IconCesta width={24} height={24} />
            <span><b>Cada relato aceito vale 1 ponto.</b> Com {CONFIG.PONTOS_META}, você ganha uma cesta básica.</span>
          </p>
        )}
      </div>
      <div className="tutorial__rodape">
        {nenhum ? (
          <>
            <button type="button" className="tutorial__btn" onClick={() => ir('/relatar')}>
              <IconCamera width={22} height={22} /> Relatar um problema
            </button>
            <button type="button" className="tutorial__link" onClick={() => ir('/inicio')}>Ver o mapa de Cotia</button>
          </>
        ) : (
          <button type="button" className="tutorial__btn" onClick={() => ir('/inicio')} disabled={carregando}>
            Ver o que está perto de mim
          </button>
        )}
      </div>
    </div>
  );
}
