// Relatos para o "perto de você" (Início e tutorial): os de exemplo da base fictícia do painel
// (dados/base_simulada.json) que ainda estão abertos. Os reais vêm de api.listarTasks.
import base from '../../../../dados/base_simulada.json';
import { metrosEntre } from './location';
import { CONFIG } from '../config';

export const RAIO_PERTO_M = 2000;

export const SITUACAO = {
  aguardando: 'Precisa de vizinhos',
  confirmado: 'Validado, na fila da prefeitura',
  em_atendimento: 'Prefeitura atendendo',
};

// Vazio quando CONFIG.RELATOS_EXEMPLO = false (produto final: só relatos reais).
export const EXEMPLOS = !CONFIG.RELATOS_EXEMPLO ? [] : base.relatos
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

/** Relatos (exemplo + reais) com a distância até `centro`, do mais perto ao mais longe. */
export function ordenarPorDistancia(centro, reais = []) {
  return [...reais, ...EXEMPLOS]
    .map((r) => ({ ...r, distancia: metrosEntre(centro.lat, centro.lng, r.lat, r.lng) }))
    .sort((a, b) => a.distancia - b.distancia);
}
