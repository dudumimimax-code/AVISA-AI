// FACHADA: as telas só importam `api` daqui e nunca sabem se é mock ou backend real.
// Trocar de mock para http = mudar VITE_API_MODE no .env. Zero mudança nas telas.
import { CONFIG } from '../config';
import { mock } from './adapters/mock';
import { http, ApiError } from './adapters/http';

const principal = CONFIG.API_MODE === 'http' ? http : mock;
const usarFallback = CONFIG.API_MODE === 'http' && CONFIG.API_FALLBACK_MOCK;

const METODOS = ['registrar', 'entrar', 'loginGoogle', 'definirCpf', 'criarRelato', 'listarTasks', 'confirmarRelato', 'obterPontos'];

export const api = {};
for (const m of METODOS) {
  api[m] = async (...args) => {
    try {
      return await principal[m](...args);
    } catch (e) {
      // Backend fora do ar na demo? Continua no mock em vez de travar na frente da banca.
      if (usarFallback && e instanceof ApiError && e.status === 0) {
        console.warn(`[api] sem conexão em ${m}; usando mock`);
        return mock[m](...args);
      }
      throw e;
    }
  };
}

export { ApiError };
