// Captura de localização ISOLADA. A ideia "GPS da foto em vez de CEP" (em votação)
// vira só uma nova estratégia aqui; nenhuma tela muda.
import { useEffect, useState } from 'react';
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

// Onde a pessoa está agora, para o relato (vale qualquer que seja o LOCATION_MODE do cadastro).
// O endereço é só para mostrar na tela; se a busca dele falhar, o ponto continua valendo.
// `endereco: false` pula a busca do endereço por extenso (o Início só precisa do ponto, e mais rápido).
export async function localAtual({ endereco = true } = {}) {
  if (!navigator.geolocation) throw new Error('Este aparelho não informa a localização.');
  const p = await new Promise((ok, falha) =>
    navigator.geolocation.getCurrentPosition(ok, (e) => falha(e), {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 60000,
    })
  ).catch((e) => {
    throw new Error(e.code === 1 ? 'Sem permissão para usar a localização.' : 'Não deu para achar sua localização.');
  });
  const local = { lat: p.coords.latitude, lng: p.coords.longitude, origem: 'gps', cep: null, endereco: null, precisao_m: Math.round(p.coords.accuracy) };
  if (CONFIG.API_MODE === 'mock' || !endereco) return local;
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&zoom=17&lat=${local.lat}&lon=${local.lng}`);
    const a = (await r.json()).address || {};
    local.endereco = [a.road, a.suburb || a.neighbourhood, a.city || a.town].filter(Boolean).join(', ') || null;
    local.cep = (a.postcode || '').replace(/\D/g, '') || null;
  } catch {
    /* sem endereço por extenso: tudo bem */
  }
  return local;
}

// Distância em metros entre dois pontos (fórmula de haversine).
export function metrosEntre(lat1, lng1, lat2, lng2) {
  const rad = (g) => (g * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(a));
}

// A margem de erro do GPS conta a favor da pessoa, mas só até 100 m (sinal muito ruim não libera de longe).
export function foraDoLocal(posicao, ponto) {
  const folga = Math.min(posicao.precisao_m || 0, 100);
  return metrosEntre(posicao.lat, posicao.lng, ponto.lat, ponto.lng) - folga > CONFIG.RAIO_CONFIRMACAO_M;
}

// Acompanha onde a pessoa está enquanto a tela estiver aberta.
export function useMinhaPosicao() {
  const [estado, setEstado] = useState({ posicao: null, erro: null });
  const [tentativa, setTentativa] = useState(0);
  useEffect(() => {
    if (!navigator.geolocation) {
      setEstado({ posicao: null, erro: 'Este aparelho não informa a localização.' });
      return undefined;
    }
    const id = navigator.geolocation.watchPosition(
      ({ coords }) => setEstado({ posicao: { lat: coords.latitude, lng: coords.longitude, precisao_m: Math.round(coords.accuracy) }, erro: null }),
      (e) => setEstado((antes) => ({ ...antes, erro: e.code === 1 ? 'Sem permissão para usar a localização.' : 'Não deu para achar sua localização.' })),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 }
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [tentativa]);
  return {
    ...estado,
    tentarDeNovo: () => {
      setEstado({ posicao: null, erro: null });
      setTentativa((n) => n + 1);
    },
  };
}

const ESTRATEGIAS ={ cep: porCep, gps: porGps };

export function obterLocalizacao(dados) {
  return (ESTRATEGIAS[CONFIG.LOCATION_MODE] || porCep)(dados);
}

export function formatarCep(v) {
  const d = limparCep(v).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}
export const cepValido = (v) => limparCep(v).length === 8;
