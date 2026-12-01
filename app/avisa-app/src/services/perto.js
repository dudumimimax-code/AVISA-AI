// Relatos para o "perto de você" (Início e tutorial): os de exemplo da base fictícia do painel
// (dados/base_simulada.json) que ainda estão abertos. Os reais vêm de api.listarTasks.
import base from '../../../../dados/base_simulada.json';
import { metrosEntre } from './location';
import { CONFIG } from '../config';
import CREDITOS from '../../../../dados/dashboard/public/fotos/creditos.json';

// As fotos de exemplo ficam no painel (dados/dashboard/public/fotos), publicado junto em ./painel/:
// o app aponta para lá em vez de copiar. Só baixam quando a pessoa toca no relato.
const PASTA_PAINEL = CONFIG.DASHBOARD_URL.replace(/\/?$/, '/');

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
    protocolo: r.protocolo,
    data: r.data,
    validadoPor: r.validado_por,
    confirmacoes: r.confirmacoes,
    real: false,
    fotoUrl: r.foto_exemplo ? PASTA_PAINEL + r.foto_exemplo.replace(/^\.\//, '') : null,
    credito: CREDITOS[r.foto_exemplo] || null, // fotos do Wikimedia Commons: autor e licença são obrigatórios
  }));

/** Relatos (exemplo + reais) com a distância até `centro`, do mais perto ao mais longe. */
export function ordenarPorDistancia(centro, reais = []) {
  return [...reais, ...EXEMPLOS]
    .map((r) => ({ ...r, distancia: metrosEntre(centro.lat, centro.lng, r.lat, r.lng) }))
    .sort((a, b) => a.distancia - b.distancia);
}
