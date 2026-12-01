// Visual comum dos mapas do app (Início e boas-vindas), igual ao do painel (dados/dashboard/src/Mapa.jsx):
// fundo cinza, fora de Cotia escurecido e o contorno oficial do município (IBGE).
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CATEGORIAS } from '../config';
import { anelDoLimite } from '../../../../dados/limite/geometria.mjs';
import limiteCotia from '../../../../dados/limite/cotia_limite.geojson?raw';

export const CORES = { buraco: '#eb6834', descarte: '#4a3aa7', esgoto: '#2a78d6', desmatamento: '#1baa7a' }; // as do painel
export const ROTULO = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c.rotulo]));
export const NIVEL = ['', 'leve', 'médio', 'urgente'];

export const COTIA = anelDoLimite(JSON.parse(limiteCotia)).map(([lon, lat]) => [lat, lon]);
export const LIMITES_COTIA = L.latLngBounds(COTIA);
const MUNDO = [[-89, -179], [-89, 179], [89, 179], [89, -179]];

const escapar = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const urlSegura = (u) => (/^(https?:\/\/|\.?\/)[^\s"'<>]*$/.test(u || '') ? u : null);

/** Balão do relato no mapa: foto (baixa só quando abre), o que é, distância, situação e crédito da foto de exemplo. */
export function balaoRelato(r, situacao) {
  const foto = urlSegura(r.fotoUrl);
  const credito = r.credito
    ? `<small class="balao__credito">Foto de exemplo: <a href="${escapar(r.credito.pagina)}" target="_blank" rel="noopener noreferrer">${escapar(r.credito.autor)}</a>, ${escapar(r.credito.licenca)}</small>`
    : '';
  return (
    '<div class="balao">' +
    (foto ? `<img class="balao__foto" src="${escapar(foto)}" alt="" loading="lazy" onerror="this.remove()">` : '') +
    `<b>${escapar(ROTULO[r.categoria] || 'Relato')}${r.distancia != null ? ` · ${metros(r.distancia)}` : ''}</b>` +
    `<span>${escapar(situacao || '')}${r.nivel ? ` · nível ${NIVEL[r.nivel] || ''}` : ''}</span>` +
    `<small>${r.real ? 'Relato real' : `${escapar(r.bairro)} · exemplo`}</small>` +
    credito +
    '</div>'
  );
}

export const metros = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);

/** Fundo cinza do OpenStreetMap, como no painel. */
export function fundoCinza(m) {
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '© OpenStreetMap · Limite: IBGE',
    className: 'mapa-fundo',
  }).addTo(m);
}

/** Escurece tudo fora do município e desenha o contorno. Nenhum dos dois captura toques. */
export function destacarCotia(m) {
  const camadas = [['mascara', 350], ['contorno', 450]].map(([nome, z]) => {
    const painel = m.createPane(nome);
    painel.style.zIndex = z;
    painel.style.pointerEvents = 'none';
    return { pane: nome, renderer: L.svg({ pane: nome, padding: 1 }), interactive: false };
  });
  L.polygon([MUNDO, COTIA], { ...camadas[0], stroke: false, fillColor: '#22282e', fillOpacity: 0.5 }).addTo(m);
  L.polygon(COTIA, { ...camadas[1], fill: false, color: '#22282e', weight: 2.5 }).addTo(m);
}
