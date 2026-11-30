// Relatos reais, gravados pela API da IA na planilha Google (planilha/Code.gs).
// Sem VITE_PLANILHA_URL o painel mostra só a base fictícia, como antes.
import { maisProximo } from '../../limite/geometria.mjs';

const URL_PLANILHA = import.meta.env?.VITE_PLANILHA_URL || '';
const CHAVE = import.meta.env?.VITE_PLANILHA_CHAVE || '';
// Onde está a API da IA (que guarda as fotos). Publicado: a URL do Render. No PC: /api, no mesmo endereço do app.
const API = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');
const CENTRO = { lat: -23.6038, lon: -46.919 };

export const planilhaLigada = () => Boolean(URL_PLANILHA && CHAVE);

/** Linha da planilha -> relato no mesmo formato da base simulada (dados/README.md). */
export function paraRelato(linha, bairros) {
  const lat = Number(linha.lat);
  const lon = Number(linha.lon);
  const temLocal = Number.isFinite(lat) && Number.isFinite(lon) && lat !== 0 && lon !== 0;
  const ponto = temLocal ? { lat, lon } : CENTRO;
  return {
    id: String(linha.id),
    protocolo: linha.protocolo,
    categoria: linha.categoria,
    nivel: Number(linha.nivel) || 1, // sem nível da IA (ela falhou ou rejeitou): conta como leve
    bairro: maisProximo(ponto.lat, ponto.lon, bairros),
    lat: ponto.lat,
    lon: ponto.lon,
    data: String(linha.data).slice(0, 10),
    chuva_mm_7d: null,
    status: linha.status,
    validado_por: linha.validado_por || null,
    confirmacoes: Number(linha.confirmacoes) || 0,
    resolvido_em: linha.resolvido_em || null,
    real: true,
    justificativa: linha.justificativa || null,
    // só link do Drive; a pasta é privada, então abre apenas para quem tem acesso
    foto: /^https:\/\/drive\.google\.com\//.test(linha.foto || '') ? linha.foto : null,
    // cópia guardada pela API da IA (ia/avisa_ia/api.py), servida no mesmo endereço do app: abre sem Drive
    fotoLocal: /^[A-Za-z0-9_-]{1,64}$/.test(String(linha.id)) ? `${API}/fotos/${linha.id}.jpg` : null,
    confianca: Number(linha.confianca) || null,
    criado_em: linha.criado_em || null,
  };
}

export async function buscarReais(bairros) {
  if (!planilhaLigada()) return [];
  const resp = await fetch(`${URL_PLANILHA}?chave=${encodeURIComponent(CHAVE)}`);
  const corpo = await resp.json();
  if (!corpo.ok) throw new Error(corpo.erro || 'planilha recusou a leitura');
  return corpo.relatos.filter((l) => l.id && l.categoria).map((l) => paraRelato(l, bairros));
}
