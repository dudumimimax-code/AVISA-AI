import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import L from 'leaflet';
import Screen from '../components/Screen';
import ProgressoPontos from '../components/ProgressoPontos';
import { IconCamera, IconCesta, IconLocal, IconPessoas } from '../components/Icons';
import { useApp } from '../state/AppContext';
import { api } from '../services/api';
import { RAIO_PERTO_M as RAIO_M, SITUACAO, ordenarPorDistancia } from '../services/perto';
import { CONFIG } from '../config';
import { CORES, LIMITES_COTIA, ROTULO, balaoRelato, destacarCotia, fundoCinza, metros } from '../services/mapaCotia';

// Início "mapa primeiro": o que está acontecendo perto de quem abriu o app.
// Mistura os relatos de exemplo da base fictícia (dados/base_simulada.json) com os relatos reais que
// aguardam vizinhos (planilha, via api.listarTasks). A tela avisa que o mapa tem dados de exemplo.
//
// Modo gancho (/inicio?gancho=1): é para onde as boas-vindas levam depois do GPS (e o menu, em "Relatos perto
// de mim"). O mapa voa até a pessoa, desenha o raio de 2 km e os relatos perto pingam um a um, com o número
// subindo junto. "Pular e explorar o app" volta ao Início normal na hora, no mesmo mapa.
const PINGS_MAXIMO = 12; // pingando no mapa; o número conta todos
const INTERVALO_PING_MS = 420;
const VOO_MS = 1200;
const ESPERA_REAIS_MS = 2500; // planilha lenta (Render acordando): segue com o que tiver
const POPUP = { minWidth: 220, maxWidth: 240 };
const AREA_COTIA = LIMITES_COTIA.pad(0.12);

const iconePing = (r, cai) =>
  L.divIcon({
    className: '',
    html: `<span class="ping${cai ? '' : ' ping--fixo'}" style="--cor:${CORES[r.categoria] || '#185fa5'}"><i></i></span>`,
    iconSize: [26, 26],
  });

function Mapa({ centro, temPosicao, relatos, animar, aoPingar }) {
  const caixa = useRef(null);
  const mapa = useRef(null);
  const camada = useRef(null);
  const aproximou = useRef(false); // toda vez que o Início abre, o mapa voa de Cotia inteira até a região da pessoa

  useEffect(() => {
    const m = L.map(caixa.current, {
      zoomControl: false,
      scrollWheelZoom: false,
      zoomSnap: 0.25,
      maxBounds: AREA_COTIA, // arrastar para fora de Cotia "bate na parede"
      maxBoundsViscosity: 1,
      maxZoom: 18,
    });
    m.fitBounds(LIMITES_COTIA.pad(0.02));
    m.setMinZoom(m.getZoom() - 0.5); // afastar no máximo um pouco além do município inteiro
    fundoCinza(m);
    destacarCotia(m);
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    camada.current = L.layerGroup().addTo(m);
    mapa.current = m;
    return () => m.remove();
  }, []);

  useEffect(() => {
    if (!relatos) return undefined; // gancho esperando os relatos reais: fica em Cotia inteira
    const m = mapa.current;
    const g = camada.current;
    g.clearLayers();
    const timers = [];

    // raio de 2 km: o "perto de você"
    L.circle([centro.lat, centro.lng], {
      radius: RAIO_M, color: '#ef9f27', weight: 2, dashArray: '6 6', fillColor: '#ef9f27', fillOpacity: 0.05, interactive: false,
    }).addTo(g);

    const perto = relatos.filter((r) => r.distancia <= RAIO_M);
    const pingam = perto.slice(0, PINGS_MAXIMO);
    // longe (e o excesso perto) ficam como bolinhas paradas, nas cores do painel; os perto pingam
    [...relatos.filter((r) => r.distancia > RAIO_M), ...perto.slice(PINGS_MAXIMO)].forEach((r) => {
      L.circleMarker([r.lat, r.lng], { radius: 5 + r.nivel * 2, color: '#ffffff', weight: 2, fillColor: CORES[r.categoria] || '#185fa5', fillOpacity: 0.85 })
        .bindPopup(balaoRelato(r, SITUACAO[r.status]), POPUP)
        .addTo(g);
    });
    const ping = (r, cai) => L.marker([r.lat, r.lng], { icon: iconePing(r, cai), keyboard: false }).bindPopup(balaoRelato(r, SITUACAO[r.status]), POPUP).addTo(g);

    if (animar || !aproximou.current) {
      aproximou.current = true;
      m.flyToBounds(L.latLng(centro.lat, centro.lng).toBounds(RAIO_M * 2), { padding: [16, 16], duration: VOO_MS / 1000 });
    }
    if (animar) {
      pingam.forEach((r, i) =>
        timers.push(setTimeout(() => { ping(r, true); aoPingar(i + 1); }, VOO_MS + 200 + i * INTERVALO_PING_MS))
      );
    } else {
      pingam.forEach((r) => ping(r, false));
    }

    if (temPosicao) {
      L.marker([centro.lat, centro.lng], {
        icon: L.divIcon({ className: '', html: '<span class="voce"><i></i></span>', iconSize: [22, 22] }),
        interactive: false,
        zIndexOffset: 1000,
      }).addTo(g);
    }
    return () => timers.forEach(clearTimeout);
  }, [centro.lat, centro.lng, temPosicao, relatos, animar, aoPingar]);

  return <div ref={caixa} className="inicio__mapa" role="region" aria-label="Mapa dos relatos perto de você" />;
}

// Missão do dia, logo abaixo do progresso: o próximo ponto que a pessoa pode ganhar agora.
// Com relato real perto esperando vizinhos, é confirmar o mais próximo; sem, é relatar.
function Missao({ relatos }) {
  const alvo = relatos.find((r) => r.real && r.status === 'aguardando');
  if (alvo) {
    return (
      <Link className="missao" to={`/tasks/${encodeURIComponent(alvo.id)}`}>
        <span className="missao__icone" style={{ '--cor': CORES[alvo.categoria] || '#185fa5' }}><IconPessoas width={24} height={24} /></span>
        <span className="missao__texto">
          <small>Missão de agora</small>
          <b>Confirme um {(ROTULO[alvo.categoria] || 'relato').toLowerCase()} a {metros(alvo.distancia)} de você</b>
        </span>
        <span className="missao__ponto">+{CONFIG.PONTOS_POR_CONFIRMACAO}</span>
      </Link>
    );
  }
  return (
    <Link className="missao" to="/relatar">
      <span className="missao__icone"><IconCamera width={24} height={24} /></span>
      <span className="missao__texto">
        <small>Missão de agora</small>
        <b>Viu algo errado na rua? Relate e ganhe ponto</b>
      </span>
      <span className="missao__ponto">+{CONFIG.PONTOS_POR_RELATO}</span>
    </Link>
  );
}

export default function Inicio() {
  const { usuario, gps, pontos } = useApp();
  const [params, setParams] = useSearchParams();
  // O ?gancho=1 só liga o modo e sai da URL na hora: voltar de um detalhe cai no Início normal, sem repetir os pings.
  const [gancho, setGancho] = useState(() => params.get('gancho') === '1');
  const [reais, setReais] = useState(null); // null = ainda buscando
  const [pingados, setPingados] = useState(0);
  const [semGps, setSemGps] = useState(false); // tocou em "Usar o centro de Cotia" sem responder ao navegador
  const loc = usuario.localizacao;
  const temLocal = Boolean(loc?.lat);
  const foraDeCotia = temLocal && !AREA_COTIA.contains([loc.lat, loc.lng]);
  const temPosicao = temLocal && !foraDeCotia; // fora de Cotia: as distâncias valem a partir do centro
  // Só mostra o "perto de você" depois que o GPS responder (sim ou não): antes disso, as distâncias seriam do lugar errado.
  const esperandoGps = gps === 'esperando' && !temLocal && !semGps;
  const centro = temPosicao ? loc : CONFIG.CENTRO_COTIA;

  useEffect(() => {
    let vivo = true;
    const desistir = setTimeout(() => vivo && setReais((r) => r ?? []), ESPERA_REAIS_MS);
    api
      .listarTasks({ usuarioId: usuario.id, lat: centro.lat, lng: centro.lng })
      .then((lista) => vivo && setReais(lista.filter((t) => t.lat != null && t.lng != null).map((t) => ({ ...t, status: 'aguardando', real: true }))))
      .catch(() => vivo && setReais((r) => r ?? []));
    return () => {
      vivo = false;
      clearTimeout(desistir);
    };
  }, [usuario.id, centro.lat, centro.lng]);

  useEffect(() => {
    if (params.get('gancho') !== '1') return;
    setGancho(true);
    setPingados(0); // reabriu pelo menu: conta de novo
    setParams({}, { replace: true });
  }, [params, setParams]);

  // No gancho, espera os reais para os pings já caírem com eles; fora dele, mostra os exemplos na hora.
  const relatos = useMemo(
    () => (gancho && reais === null ? null : ordenarPorDistancia(centro, reais ?? [])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gancho, reais, centro.lat, centro.lng]
  );
  const noRaio = (relatos || []).filter((r) => r.distancia <= RAIO_M);
  const precisam = noRaio.filter((r) => r.status === 'aguardando').length;
  const onde = temPosicao ? 'de você' : 'do centro de Cotia';
  const pularGancho = () => setGancho(false);

  if (esperandoGps) {
    return (
      <Screen classe="inicio inicio--esperando" titulo="Procurando onde você está" subtitulo="Aceite o pedido de localização para ver o que está acontecendo perto de você.">
        <div className="inicio__gps" aria-hidden="true">
          <span className="inicio__gps-onda" />
          <span className="inicio__gps-onda inicio__gps-onda--2" />
          <IconLocal width={44} height={44} />
        </div>
        <button type="button" className="btn btn--ghost" onClick={() => setSemGps(true)}>
          Usar o centro de Cotia
        </button>
      </Screen>
    );
  }

  const mapa = <Mapa centro={centro} temPosicao={temPosicao} relatos={relatos} animar={gancho} aoPingar={setPingados} />;
  const avisoLocal = foraDeCotia
    ? 'Você está fora de Cotia: distâncias a partir do centro da cidade.'
    : temPosicao ? 'Distâncias a partir de onde você está.' : 'Sem GPS: distâncias a partir do centro de Cotia.';

  if (gancho) {
    const carregando = relatos === null;
    const nenhum = !carregando && noRaio.length === 0;
    const terminou = !carregando && pingados >= Math.min(noRaio.length, PINGS_MAXIMO);
    const numero = terminou ? noRaio.length : pingados;
    const titulo = carregando || (!nenhum && pingados === 0) // enquanto o mapa voa até a pessoa
      ? `Procurando relatos perto ${onde}…`
      : nenhum
        ? `Não encontramos nenhum relato perto ${onde}.`
        : (
          <span className="inicio__contagem" aria-live="polite">
            <b className="inicio__numero" key={numero}>{numero}</b>
            <span>{noRaio.length === 1 ? 'relato aberto' : 'relatos abertos'} a até 2 km {onde}</span>
          </span>
        );
    const subtitulo = nenhum
      ? 'Que bom! Quer relatar alguma coisa?'
      : terminou
        ? precisam
          ? `${precisam} ${precisam === 1 ? 'precisa' : 'precisam'} de vizinhos para confirmar. Toque nos pontos para ver.`
          : 'Toque nos pontos para ver o que já foi avisado.'
        : ' ';

    return (
      <Screen classe="inicio inicio--gancho" topo={mapa} titulo={titulo} subtitulo={subtitulo}>
        {nenhum ? (
          <Link className="btn btn--primary inicio__relatar" to="/relatar">
            <IconCamera width={24} height={24} /> Relatar um problema
          </Link>
        ) : (
          !carregando && (
            <p className="inicio__premio">
              <IconCesta width={24} height={24} />
              <span><b>Cada relato aceito vale 1 ponto.</b> Com {CONFIG.PONTOS_META}, você ganha uma cesta básica.</span>
            </p>
          )
        )}
        <button type="button" className="btn btn--ghost" onClick={pularGancho}>
          {terminou || nenhum ? 'Explorar o app' : 'Pular e explorar o app'}
        </button>
        <p className="meta inicio__aviso">Para ver de novo: menu ☰ › Relatos perto de mim.</p>
      </Screen>
    );
  }

  const subtitulo = noRaio.length
    ? `${noRaio.length} ${noRaio.length === 1 ? 'relato aberto' : 'relatos abertos'} a até 2 km${precisam ? ` · ${precisam} ${precisam === 1 ? 'precisa' : 'precisam'} de você` : ''}`
    : 'Nenhum relato aberto a até 2 km. Veja os mais próximos.';

  return (
    <Screen classe="inicio" topo={mapa} titulo="O que está acontecendo perto de você" subtitulo={subtitulo}>
      <Link className="btn btn--primary inicio__relatar" to="/relatar">
        <IconCamera width={24} height={24} /> Relatar aqui
      </Link>

      <ProgressoPontos pontos={pontos} />
      <Missao relatos={relatos || []} />

      <p className="meta inicio__aviso">
        {avisoLocal} {CONFIG.RELATOS_EXEMPLO ? 'O mapa mistura relatos de exemplo com os relatos reais.' : ''}
      </p>
    </Screen>
  );
}
