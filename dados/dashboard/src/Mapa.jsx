import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet.heat';
import { CATEGORIAS, NIVEIS, STATUS } from './analise.js';

const COR = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c.cor]));
const ROTULO = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c.rotulo]));
// Um só matiz, do claro ao escuro: mais escuro = mais concentração/gravidade.
const CALOR = { 0.2: '#f9c9a8', 0.45: '#f08a52', 0.7: '#d6491f', 1: '#7a1f0a' };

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

const dataBR =(d) => d.split('-').reverse().join('/');

function balao(r) {
  return `<strong>${ROTULO[r.categoria]} · nível ${NIVEIS[r.nivel]}</strong><br>
    ${r.bairro} · ${dataBR(r.data)}<br>${STATUS[r.status]}${r.protocolo ? `<br>Protocolo ${r.protocolo}` : ''}`;
}

export default function Mapa({ relatos, bairros, foco }) {
  const [modo, setModo] = useState('calor');
  const caixa = useRef(null);
  const mapa = useRef(null);
  const camada = useRef(null);
  const destaque = useRef(null);

  useEffect(() => {
    const m = L.map(caixa.current, { scrollWheelZoom: false, zoomSnap: 0.25 });
    m.fitBounds(L.latLngBounds(bairros.map((b) => [b.lat, b.lon])).pad(0.08));
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '© colaboradores do OpenStreetMap',
      className: 'mapa-fundo',
    }).addTo(m);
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
      camada.current = L.heatLayer(
        relatos.map((r) => [r.lat, r.lon, r.nivel / 3]),
        { radius: 22, blur: 20, maxZoom: 14, minOpacity: 0.3, gradient: CALOR },
      );
    } else {
      camada.current = L.layerGroup(relatos.map((r) =>
        L.circleMarker([r.lat, r.lon], {
          radius: 3 + r.nivel * 2, color: '#fff', weight: 1.5, fillColor: COR[r.categoria], fillOpacity: 0.9,
        }).bindPopup(balao(r))));
    }
    camada.current.addTo(m);
    return () => { camada.current.remove(); };
  }, [relatos, modo, bairros]);

  // Relato escolhido na fila de atendimento.
  useEffect(() => {
    if (!foco) return undefined;
    const m = mapa.current;
    m.setView([foco.lat, foco.lon], 15, { animate: false });
    destaque.current = L.circleMarker([foco.lat, foco.lon], {
      radius: 12, color: '#22282e', weight: 3, fillColor: COR[foco.categoria], fillOpacity: 0.9,
    }).addTo(m).bindPopup(balao(foco)).openPopup();
    caixa.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return () => { destaque.current.remove(); };
  }, [foco, bairros]);

  const verCidade = () => mapa.current.fitBounds(L.latLngBounds(bairros.map((b) => [b.lat, b.lon])).pad(0.08));

  return (
    <section className="cartao cartao--mapa">
      <div className="cartao__topo">
        <div>
          <h2>{modo === 'calor' ? 'Mapa de calor' : 'Relatos no mapa'}</h2>
          <p className="sub">
            {modo === 'calor' ? 'Mais escuro: mais relatos e mais graves.' : 'Cor: categoria. Tamanho: nível de gravidade.'}
          </p>
        </div>
        <div className="botoes">
          <button type="button" className="botao" onClick={verCidade}>Ver cidade</button>
          <div className="alternar" role="group" aria-label="Tipo de mapa">
            {[['calor', 'Calor'], ['pontos', 'Pontos']].map(([id, nome]) => (
              <button key={id} type="button" aria-pressed={modo === id} onClick={() => setModo(id)}>{nome}</button>
            ))}
          </div>
        </div>
      </div>
      <div ref={caixa} className="mapa" />
      {modo === 'calor' ? (
        <div className="legenda"><span>Menos</span><i className="legenda__rampa" /><span>Mais</span></div>
      ) : (
        <ul className="legenda">
          {CATEGORIAS.map((c) => <li key={c.id}><i style={{ background: c.cor }} />{c.rotulo}</li>)}
        </ul>
      )}
    </section>
  );
}
