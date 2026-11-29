import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet.heat';
import { CATEGORIAS } from './analise.js';
import limiteTexto from '../../limite/cotia_limite.geojson?raw';
import { anelDoLimite } from '../../limite/geometria.mjs';

const COR = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c.cor]));
// Limite oficial de Cotia (IBGE), convertido para a ordem [lat, lon] do Leaflet.
const COTIA = anelDoLimite(JSON.parse(limiteTexto)).map(([lon, lat]) => [lat, lon]);
const MUNDO = [[-89, -179], [-89, 179], [89, 179], [89, -179]];
const enquadrar = (m) => m.fitBounds(L.latLngBounds(COTIA).pad(0.02));

// Escurece tudo fora do município e desenha o contorno.
function destacarCotia(m) {
  // Máscara abaixo dos dados; contorno acima deles. Nenhum dos dois captura cliques.
  const camadas = [['mascara', 350], ['contorno', 450]].map(([nome, z]) => {
    const painel = m.createPane(nome);
    painel.style.zIndex = z;
    painel.style.pointerEvents = 'none';
    return { pane: nome, renderer: L.svg({ pane: nome, padding: 1 }), interactive: false };
  });
  L.polygon([MUNDO, COTIA], { ...camadas[0], stroke: false, fillColor: '#22282e', fillOpacity: 0.5 }).addTo(m);
  L.polygon(COTIA, { ...camadas[1], fill: false, color: '#22282e', weight: 2.5 }).addTo(m);
}

// Bairros vizinhos: o nome vai para um lado do ponto, para um não cobrir o outro.
const LADO = {
  'Centro': 'esquerda',
  'Portão': 'direita',
  'Parque Miguel Mirizola': 'esquerda',
  'Parque Rincão': 'direita',
  'Granja Viana': 'acima',
  'Jardim da Glória': 'abaixo',
  'Água Espraiada': 'acima',
  'Caucaia do Alto': 'abaixo',
};

export default function Mapa({ relatos, bairros, foco, aoEscolher }) {
  const [modo, setModo] = useState('pontos'); // pontos por padrão: os focos de cada categoria aparecem mais limpos
  const caixa = useRef(null);
  const mapa = useRef(null);
  const camada = useRef(null);
  const destaque = useRef(null);

  useEffect(() => {
    const m = L.map(caixa.current, { scrollWheelZoom: false, zoomSnap: 0.25 });
    enquadrar(m);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '© colaboradores do OpenStreetMap · Limite: IBGE',
      className: 'mapa-fundo',
    }).addTo(m);
    destacarCotia(m);
    // Nomes dos bairros: continuam situando o mapa mesmo sem internet.
    for (const b of bairros) {
      L.marker([b.lat, b.lon], {
        interactive: false,
        keyboard: false,
        icon: L.divIcon({
          className: `rotulo-bairro rotulo-bairro--${LADO[b.nome] ?? 'centro'}`,
          html: `<span>${b.nome}</span>`,
          iconSize: [0, 0],
        }),
      }).addTo(m);
    }
    mapa.current = m;
    return () => { m.remove(); mapa.current = null; };
  }, [bairros]);

  useEffect(() => {
    const m = mapa.current;
    if (modo === 'calor') {
      // Uma camada de calor por categoria, na mesma cor dos pontos.
      camada.current = L.layerGroup(CATEGORIAS.flatMap((c) => {
        const dela = relatos.filter((r) => r.categoria === c.id);
        if (!dela.length) return [];
        return L.heatLayer(
          dela.map((r) => [r.lat, r.lon, r.nivel / 3]),
          { radius: 13, blur: 11, maxZoom: 12, minOpacity: 0.35, gradient: { 0: c.cor, 1: c.cor } },
        );
      }));
    } else {
      camada.current = L.layerGroup(relatos.map((r) =>
        L.circleMarker([r.lat, r.lon], {
          radius: 3 + r.nivel * 2, color: '#fff', weight: 1.5, fillColor: COR[r.categoria], fillOpacity: 0.9,
        }).on('click', () => aoEscolher(r))));
    }
    camada.current.addTo(m);
    return () => { camada.current.remove(); };
  }, [relatos, modo, bairros, aoEscolher]);

  // Relato escolhido na fila de atendimento.
  useEffect(() => {
    if (!foco) return undefined;
    const m = mapa.current;
    m.setView([foco.lat, foco.lon], 15, { animate: false });
    destaque.current = L.circleMarker([foco.lat, foco.lon], {
      radius: 12, color: '#22282e', weight: 3, fillColor: COR[foco.categoria], fillOpacity: 0.9,
    }).addTo(m).on('click', () => aoEscolher(foco))
      // etiqueta fixa: deixa claro qual é o relato e que tocar abre a ficha com a foto
      .bindTooltip(`${foco.protocolo || 'Relato'} · toque para ver`, { permanent: true, interactive: true, direction: 'top', offset: [0, -12], className: 'etiqueta-foco' });
    caixa.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return () => { destaque.current.remove(); };
  }, [foco, bairros, aoEscolher]);

  return (
    <section className="cartao cartao--mapa">
      <div className="cartao__topo">
        <div>
          <h2>{modo === 'calor' ? 'Mapa de calor' : 'Relatos no mapa'}</h2>
          <p className="sub">
            {modo === 'calor' ? 'Cor: categoria. Mais forte: mais relatos e mais graves.' : 'Cor: categoria. Tamanho: gravidade. Toque num ponto para ver o relato.'}
          </p>
        </div>
        <div className="botoes">
          <button type="button" className="botao" onClick={() => enquadrar(mapa.current)}>Ver cidade</button>
          <div className="alternar" role="group" aria-label="Tipo de mapa">
            {[['calor', 'Calor'], ['pontos', 'Pontos']].map(([id, nome]) => (
              <button key={id} type="button" aria-pressed={modo === id} onClick={() => setModo(id)}>{nome}</button>
            ))}
          </div>
        </div>
      </div>
      <div ref={caixa} className="mapa" />
      <ul className="legenda">
        {CATEGORIAS.map((c) => <li key={c.id}><i style={{ background: c.cor }} />{c.rotulo}</li>)}
      </ul>
    </section>
  );
}
