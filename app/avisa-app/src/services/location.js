// Captura de localização ISOLADA. A ideia "GPS da foto em vez de CEP" (em votação)
// vira só uma nova estratégia aqui; nenhuma tela muda.
import { CONFIG } from '../config';

const limparCep = (cep) => String(cep || '').replace(/\D/g, '');

async function porCep({ cep }) {
  const c = limparCep(cep);
  const base = { cep: c, ...CONFIG.CENTRO_COTIA, origem: 'aproximada', endereco: null };
  if (CONFIG.API_MODE === 'mock') {
    // sem rede: espalha um pouco ao redor do centro para o mapa/tasks parecerem reais
    const jitter = () => (Math.random() - 0.5) * 0.02;
    return { ...base, lat: base.lat + jitter(), lng: base.lng + jitter() };
  }
  try {
    const via = await (await fetch(`https://viacep.com.br/ws/${c}/json/`)).json();
    if (via.erro) throw new Error('CEP não encontrado');
    const endereco = [via.logradouro, via.bairro, via.localidade].filter(Boolean).join(', ');
    const q = encodeURIComponent(`${endereco}, Brasil`);
    const geo = await (await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${q}`)).json();
    if (geo[0]) return { cep: c, lat: +geo[0].lat, lng: +geo[0].lon, endereco, origem: 'cep' };
    return { ...base, endereco };
  } catch {
    return base; // nunca bloqueia o cadastro por falha de rede
  }
}

function porGps() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Este aparelho não tem GPS'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, origem: 'gps', endereco: null, cep: null }),
      () => reject(new Error('Permita o acesso à localização para continuar')),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });
}

const ESTRATEGIAS = { cep: porCep, gps: porGps };

export function obterLocalizacao(dados) {
  return (ESTRATEGIAS[CONFIG.LOCATION_MODE] || porCep)(dados);
}

export function formatarCep(v) {
  const d = limparCep(v).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}
export const cepValido = (v) => limparCep(v).length === 8;
