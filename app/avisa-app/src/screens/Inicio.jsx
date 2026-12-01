import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import Screen from '../components/Screen';
import { IconCamera, IconLocal, IconSeta } from '../components/Icons';
import { useApp } from '../state/AppContext';
import { api } from '../services/api';
import { metrosEntre } from '../services/location';
import { CONFIG, CATEGORIAS } from '../config';
import base from '../../../../dados/base_simulada.json';
import { anelDoLimite } from '../../../../dados/limite/geometria.mjs';
import limiteCotia from '../../../../dados/limite/cotia_limite.geojson?raw';

// Início "mapa primeiro": o que está acontecendo perto de quem abriu o app.
// Mistura os relatos de exemplo da base fictícia (dados/base_simulada.json) com os relatos reais que
// aguardam vizinhos (planilha, via api.listarTasks). A tela avisa que o mapa tem dados de exemplo.
const RAIO_M = 2000;
const CORES = { buraco: '#eb6834', descarte: '#4a3aa7', esgoto: '#2a78d6', desmatamento: '#1baa7a' }; // as do painel
const ROTULO = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c.rotulo]));
const SITUACAO = {
  aguardando: 'Precisa de vizinhos',
  confirmado: 'Validado, na fila da prefeitura',
  em_atendimento: 'Prefeitura atendendo',
};
const NIVEL = ['', 'leve', 'médio', 'urgente'];

// Mesmo visual do mapa do painel (dados/dashboard/src/Mapa.jsx): fundo cinza, fora de Cotia escurecido
// e o contorno oficial do município (IBGE). O mapa fica preso em Cotia: dá para aproximar, não para viajar.
const COTIA = anelDoLimite(JSON.parse(limiteCotia)).map(([lon, lat]) => [lat, lon]);
const LIMITES_COTIA = L.latLngBounds(COTIA);
const MUNDO = [[-89, -179], [-89, 179], [89, 179], [89, -179]];

function destacarCotia(m) {
  const camadas = [['mascara', 350], ['contorno', 450]].map(([nome, z]) => {
    const painel = m.createPane(nome);
    painel.style.zIndex = z;
    painel.style.pointerEvents = 'none';
    return { pane: nome, renderer: L.svg({ pane: nome, padding: 1 }), interactive: false };
  });
  L.polygon([MUNDO, COTIA], { ...camadas[0], stroke: false, fillColor: '#22282e', fillOpacity: 0.5 }).addTo(m);
  L.polygon(COTIA, { ...camadas[1], fill: false, color: '#22282e', weight: 2.5 }).addTo(m);
}

const EXEMPLOS = base.relatos
  .filter((r) => SITUACAO[r.status])
  .map((r) => ({
    id: r.id,
    categoria: r.categoria === 'descarte_irregular' ? 'descarte' : r.categoria,
    nivel: r.nivel,
    lat: r.lat,
    lng: r.lon,
    status: r.status,
    bairro: r.bairro,
    real: false,
  }));

const metros = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);

function Mapa({ centro, temPosicao, relatos }) {
  const caixa = useRef(null);
  const mapa = useRef(null);
  const camada = useRef(null);

  useEffect(() => {
    const m = L.map(caixa.current, {
      zoomControl: false,
      scrollWheelZoom: false,
      zoomSnap: 0.25,
      maxBounds: LIMITES_COTIA.pad(0.12), // arrastar para fora de Cotia "bate na parede"
      maxBoundsViscosity: 1,
      maxZoom: 18,
    });
    m.fitBounds(LIMITES_COTIA.pad(0.02));
    m.setMinZoom(m.getZoom() - 0.5); // afastar no máximo um pouco além do município inteiro
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '© OpenStreetMap · Limite: IBGE',
      className: 'mapa-fundo',
    }).addTo(m);
    destacarCotia(m);
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    camada.current = L.layerGroup().addTo(m);
    mapa.current = m;
    return () => m.remove();
  }, []);

  useEffect(() => {
    const m = mapa.current;
    const g = camada.current;
    g.clearLayers();
    relatos.forEach((r) => {
      L.circleMarker([r.lat, r.lng], {
        radius: 6 + r.nivel * 2,
        color: '#ffffff',
        weight: 2,
        fillColor: CORES[r.categoria] || '#185fa5',
        fillOpacity: 0.9,
      })
        .bindPopup(
          `<b>${ROTULO[r.categoria] || 'Relato'}</b><br>${SITUACAO[r.status] || ''} · nível ${NIVEL[r.nivel] || ''}` +
            `<br><small>${r.real ? 'Relato real' : `${r.bairro} · exemplo`}</small>`
        )
        .addTo(g);
    });
    if (temPosicao) {
      L.circleMarker([centro.lat, centro.lng], { radius: 9, color: '#ffffff', weight: 3, fillColor: '#0c447c', fillOpacity: 1 })
        .bindPopup('Você está aqui')
        .addTo(g);
    }
  }, [centro.lat, centro.lng, temPosicao, relatos]);

  return <div ref={caixa} className="inicio__mapa" role="region" aria-label="Mapa dos relatos perto de você" />;
}

export default function Inicio() {
  const { usuario, gps } = useApp();
  const [reais, setReais] = useState([]);
  const [semGps, setSemGps] = useState(false); // tocou em "Usar o centro de Cotia" sem responder ao navegador
  const temPosicao = Boolean(usuario.localizacao?.lat);
  // Só mostra o "perto de você" depois que o GPS responder (sim ou não): antes disso, as distâncias seriam do lugar errado.
  const esperandoGps = gps === 'esperando' && !temPosicao && !semGps;
  const centro = temPosicao ? usuario.localizacao : CONFIG.CENTRO_COTIA;

  useEffect(() => {
    api
      .listarTasks({ usuarioId: usuario.id, lat: centro.lat, lng: centro.lng })
      .then((lista) => setReais(lista.filter((t) => t.lat != null && t.lng != null).map((t) => ({ ...t, status: 'aguardando', real: true }))))
      .catch(() => setReais([]));
  }, [usuario.id, centro.lat, centro.lng]);

  const relatos = useMemo(
    () =>
      [...reais, ...EXEMPLOS]
        .map((r) => ({ ...r, distancia: metrosEntre(centro.lat, centro.lng, r.lat, r.lng) }))
        .sort((a, b) => a.distancia - b.distancia),
    [reais, centro.lat, centro.lng]
  );
  const noRaio = relatos.filter((r) => r.distancia <= RAIO_M);
  const precisam = noRaio.filter((r) => r.status === 'aguardando').length;
  const subtitulo = noRaio.length
    ? `${noRaio.length} ${noRaio.length === 1 ? 'relato aberto' : 'relatos abertos'} a até 2 km${precisam ? ` · ${precisam} ${precisam === 1 ? 'precisa' : 'precisam'} de você` : ''}`
    : 'Nenhum relato aberto a até 2 km. Veja os mais próximos.';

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

  return (
    <Screen
      classe="inicio"
      topo={<Mapa centro={centro} temPosicao={temPosicao} relatos={relatos} />}
      titulo="O que está acontecendo perto de você"
      subtitulo={subtitulo}
    >
      <Link className="btn btn--primary inicio__relatar" to="/relatar">
        <IconCamera width={24} height={24} /> Relatar aqui
      </Link>

      <ul className="inicio__lista">
        {relatos.slice(0, 4).map((r) => {
          const conteudo = (
            <>
              <i className="inicio__ponto" style={{ background: CORES[r.categoria] }} aria-hidden="true" />
              <span className="inicio__texto">
                <b>{ROTULO[r.categoria] || 'Relato'} · {metros(r.distancia)}</b>
                <small>{SITUACAO[r.status]}{r.real ? ' · relato real' : ` · ${r.bairro}`}</small>
              </span>
              {r.real && <IconSeta width={18} height={18} />}
            </>
          );
          return (
            <li key={r.id}>
              {r.real ? <Link className="inicio__item" to={`/tasks/${r.id}`}>{conteudo}</Link> : <div className="inicio__item">{conteudo}</div>}
            </li>
          );
        })}
      </ul>

      <p className="meta inicio__aviso">
        {temPosicao ? 'Distâncias a partir de onde você está.' : 'Sem GPS: distâncias a partir do centro de Cotia.'} O mapa mistura relatos de exemplo com os relatos reais.
      </p>
    </Screen>
  );
}
