// Relatos para o "perto de você" (Início e tutorial): os de exemplo da base fictícia do painel
// (dados/base_simulada.json) que ainda estão abertos. Os reais vêm de api.listarTasks.
import base from '../../../../dados/base_simulada.json';
import { metrosEntre } from './location';
import { CONFIG } from '../config';
import CREDITOS from '../../../../dados/dashboard/public/fotos/creditos.json';
import CREDITOS_DEPOIS from '../../public/depois/creditos.json';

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

// ---------- Resolvidos (aba Tasks › Resolvidos) ----------
// Relatos resolvidos da base fictícia, com foto do banco de treino (não são reais). O "relatório" de cada um é
// automático, calculado das datas: dias do relato ao conserto e a média de Cotia para a mesma categoria.
// Ninguém precisa escrever nada.
const DIA_MS = 86400000;
const dias = (de, ate) => Math.max(1, Math.round((Date.parse(ate) - Date.parse(de)) / DIA_MS));

export const RESOLVIDOS_EXEMPLO = base.relatos
  .filter((r) => r.status === 'resolvido' && r.resolvido_em && r.data)
  .map((r) => ({
    id: r.id,
    protocolo: r.protocolo,
    categoria: r.categoria === 'descarte_irregular' ? 'descarte' : r.categoria,
    nivel: r.nivel,
    lat: r.lat,
    lng: r.lon,
    bairro: r.bairro,
    data: r.data,
    resolvidoEm: r.resolvido_em,
    validadoPor: r.validado_por,
    confirmacoes: r.confirmacoes,
    dias: dias(r.data, r.resolvido_em),
    fotoUrl: r.foto_exemplo ? PASTA_PAINEL + r.foto_exemplo.replace(/^\.\//, '') : null,
    credito: CREDITOS[r.foto_exemplo] || null,
    // "depois" ilustrativo, uma foto livre do Wikimedia Commons por categoria (public/depois), até a Prefeitura mandar as reais
    ...depoisIlustrativo(r.categoria === 'descarte_irregular' ? 'descarte' : r.categoria),
  }));

function depoisIlustrativo(categoria) {
  const credito = CREDITOS_DEPOIS[categoria];
  return credito ? { fotoDepoisUrl: `${import.meta.env.BASE_URL}depois/${categoria}.jpg`, creditoDepois: credito, depoisIlustrativo: true } : {};
}

/** Média de dias até resolver, por categoria (sobre todos os resolvidos da base). */
export const MEDIA_DIAS = Object.fromEntries(
  Object.entries(
    RESOLVIDOS_EXEMPLO.reduce((acc, r) => {
      (acc[r.categoria] ||= []).push(r.dias);
      return acc;
    }, {})
  ).map(([cat, lista]) => [cat, Math.round(lista.reduce((a, b) => a + b, 0) / lista.length)])
);

/** Os resolvidos mais perto de `centro`, com a distância. */
export function resolvidosPerto(centro, quantos = 8) {
  return RESOLVIDOS_EXEMPLO
    .map((r) => ({ ...r, distancia: metrosEntre(centro.lat, centro.lng, r.lat, r.lng) }))
    .sort((a, b) => a.distancia - b.distancia)
    .slice(0, quantos);
}
