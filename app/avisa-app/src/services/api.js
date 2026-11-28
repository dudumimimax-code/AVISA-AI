// FACHADA: as telas só importam `api` daqui e nunca sabem se é mock ou backend real.
// Trocar de mock para backend = mudar VITE_API_MODE no .env. Zero mudança nas telas.
//   mock    -> tudo falso, no navegador
//   hibrido -> só os grupos de VITE_API_REAL vão ao backend; o resto fica no mock
//   http    -> tudo no backend
import { CONFIG, GRUPOS_API } from '../config';
import { mock } from './adapters/mock';
import { http, ApiError } from './adapters/http';

const METODOS = Object.values(GRUPOS_API).flat();

const metodosHibridos = CONFIG.API_REAL.flatMap((grupo) => {
  if (!GRUPOS_API[grupo]) console.warn(`[api] grupo desconhecido em VITE_API_REAL: "${grupo}"`);
  return GRUPOS_API[grupo] || [];
});
const reais = new Set({ http: METODOS, hibrido: metodosHibridos }[CONFIG.API_MODE] || []);

export const api = {};
for (const m of METODOS) {
  api[m] = async (...args) => {
    if (!reais.has(m)) return mock[m](...args);
    try {
      return await http[m](...args);
    } catch (e) {
      // Backend fora do ar na demo? Continua no mock em vez de travar na frente da banca.
      if (CONFIG.API_FALLBACK_MOCK && e instanceof ApiError && e.status === 0) {
        console.warn(`[api] sem conexão em ${m}; usando mock`);
        return mock[m](...args);
      }
      throw e;
    }
  };
}

// Modo híbrido com pontos ainda falsos: o que o backend aceitou também precisa contar na cartela.
const pontosFalsos = CONFIG.API_MODE === 'hibrido' && !reais.has('obterPontos');

const enviarRelato = api.criarRelato;
api.criarRelato = async (dados) => {
  const relato = await enviarRelato(dados);
  // `simulado` = veio do mock (fallback), que já somou o ponto
  if (pontosFalsos && reais.has('criarRelato') && !relato.simulado && relato.status !== 'rejeitado') {
    await mock.creditarPonto(dados.usuarioId, CONFIG.PONTOS_POR_RELATO);
  }
  return relato;
};

const enviarConfirmacao = api.confirmarRelato;
api.confirmarRelato = async (dados) => {
  const resposta = await enviarConfirmacao(dados);
  if (resposta.pontos) return resposta;
  // O backend não mandou os pontos junto. A confirmação já foi aceita: falha aqui não vira erro na tela.
  const pontos = await api.obterPontos(dados.usuarioId).catch(() => null);
  return { ...resposta, pontos };
};

export { ApiError };
