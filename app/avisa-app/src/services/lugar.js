// Nome do lugar de um relato (rua · bairro) a partir das coordenadas, para os cartões das Tasks.
// Usa o Nominatim (OpenStreetMap), como o resto do app: uma consulta por vez, com 1,1 s entre elas
// (regra de uso do serviço), e guarda o resultado no aparelho. Só vão as coordenadas do relato, nada da pessoa.
// Sem resposta, cai no bairro mais próximo da base de exemplo do painel (aproximado, marcado "região").
import base from '../../../../dados/base_simulada.json';
import { load, save } from './storage';
import { metrosEntre } from './location';

const CHAVE = 'lugares';
const chave = (lat, lng) => `${Number(lat).toFixed(4)},${Number(lng).toFixed(4)}`;
let fila = Promise.resolve();

function bairroMaisProximo(lat, lng) {
  let melhor = null;
  let menor = Infinity;
  for (const r of base.relatos) {
    const d = metrosEntre(lat, lng, r.lat, r.lon);
    if (d < menor) { menor = d; melhor = r.bairro; }
  }
  return melhor && menor < 1500 ? `Região do ${melhor}` : null;
}

export function lugarGuardado(lat, lng) {
  return load(CHAVE, {})[chave(lat, lng)] || null;
}

export function nomeDoLugar(lat, lng) {
  if (lat == null || lng == null) return Promise.resolve(null);
  const k = chave(lat, lng);
  const guardado = load(CHAVE, {})[k];
  if (guardado) return Promise.resolve(guardado);
  const vez = fila.then(async () => {
    let nome = null;
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&zoom=17&lat=${lat}&lon=${lng}`);
      const a = (await r.json()).address || {};
      nome = [a.road, a.suburb || a.neighbourhood || a.quarter].filter(Boolean).join(' · ') || null;
    } catch {
      /* sem rede ou limite: usa a região */
    }
    await new Promise((ok) => setTimeout(ok, 1100));
    if (nome) save(CHAVE, { ...load(CHAVE, {}), [k]: nome });
    return nome || bairroMaisProximo(lat, lng);
  });
  fila = vez.catch(() => {});
  return vez;
}
