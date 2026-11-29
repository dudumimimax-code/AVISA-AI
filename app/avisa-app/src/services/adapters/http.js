// Fala com o backend real (FastAPI, Node, o que o grupo escolher).
// Caminhos: config.js (ENDPOINTS). Nomes de campos: mappers.js.
// SEGURANÇA: quem é o usuário vem do TOKEN de sessão (Authorization), nunca de um id enviado pelo app.
import { CONFIG, ENDPOINTS, API_CATEGORIA_IDS } from '../../config';
import { load } from '../storage';
import { chaveLancamento } from '../chave';
import { normalizarRelato, normalizarPontos, normalizarUsuario, normalizarLista, normalizarListaBlog, normalizarRelatorioIA } from '../mappers';

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.status = status; // 0 = sem conexão
  }
}

// publico: rotas de login/cadastro, que não levam token e cujo 401 significa "dados errados", não "sessão vencida"
async function request(endpoint, { arg, query, body, publico = false } = {}) {
  const qs = query ? '?' + new URLSearchParams(Object.entries(query).filter(([, v]) => v != null)) : '';
  const url = CONFIG.API_URL + endpoint.path(arg) + qs;
  const headers = {};
  const token = publico ? null : load('token', null);
  if (token) headers.Authorization = `Bearer ${token}`;
  const chave = chaveLancamento();
  if (chave) headers['X-Avisa-Chave'] = chave;
  const init = { method: endpoint.method, headers };
  if (body instanceof FormData) init.body = body;
  else if (body) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(url, init);
  } catch {
    throw new ApiError('Sem conexão com o servidor', 0);
  }
  // o proxy do Vite marca assim quando o backend está desligado (vite.config.js)
  if (res.headers.get('x-avisa-sem-backend')) throw new ApiError('Sem conexão com o servidor', 0);
  if (!res.ok) {
    let detalhe = '';
    try {
      const j = await res.json();
      detalhe = j.detail || j.message || '';
    } catch {}
    // Só quem emite a sessão pode dizer que ela venceu. No modo híbrido sem `auth`, o login é de demonstração:
    // um 401 ali é de outra coisa (a chave de lançamento da IA) e não pode deslogar nem apagar o relato na tela.
    const loginReal = CONFIG.API_MODE === 'http' || CONFIG.API_REAL.includes('auth');
    if (res.status === 401 && token && loginReal) window.dispatchEvent(new Event('avisa:sessao-expirada'));
    throw new ApiError(typeof detalhe === 'string' && detalhe ? detalhe : `Erro ${res.status}`, res.status);
  }
  return res.status === 204 ? null : res.json();
}

export const http = {
  async registrar({ nome, email, cpf, senha }) {
    return normalizarUsuario(await request(ENDPOINTS.registrar, { body: { nome, email, cpf, senha }, publico: true }));
  },

  async entrar({ email, senha }) {
    return normalizarUsuario(await request(ENDPOINTS.entrar, { body: { email, senha }, publico: true }));
  },

  // Envia o id_token do Google; o BACKEND confere com o Google e devolve a sessão.
  async loginGoogle({ credencial }) {
    return normalizarUsuario(await request(ENDPOINTS.loginGoogle, { body: { id_token: credencial }, publico: true }));
  },

  async entrarComCpf({ nome, cpf }) {
    return normalizarUsuario(await request(ENDPOINTS.entrarComCpf, { body: { nome, cpf }, publico: true }));
  },

  // `codigo` = o code que o gov.br devolve no redirecionamento; o BACKEND troca por token e lê nome e CPF.
  async loginGovBr({ codigo }) {
    return normalizarUsuario(await request(ENDPOINTS.loginGovBr, { body: { codigo }, publico: true }));
  },

  async definirCpf({ cpf }) {
    await request(ENDPOINTS.definirCpf, { body: { cpf } });
    return { cpfCadastrado: true };
  },

  async criarRelato({ fotos, categoria, localizacao }) {
    const form = new FormData();
    fotos.forEach((f) => form.append('fotos', f)); // o campo se repete, na ordem das fotos
    form.append('categoria', API_CATEGORIA_IDS[categoria] || categoria);
    if (localizacao?.lat != null) form.append('lat', localizacao.lat);
    if (localizacao?.lng != null) {
      form.append('lng', localizacao.lng);
      // `lon` é o nome que a IA lê. Posição 'aproximada' (CEP não localizado = centro de Cotia)
      // não vai: a IA compararia com o GPS da foto e acusaria distância que não existe.
      if (localizacao.origem !== 'aproximada') form.append('lon', localizacao.lng);
    }
    if (localizacao?.cep) form.append('cep', localizacao.cep);
    // A IA não cria id; o app gera um para o relato e para o registro antifraude de fotos repetidas.
    // (sem crypto.randomUUID: ele não existe no celular abrindo o app por http://IP:5173)
    const idRelato = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    form.append('id_relato', idRelato);
    const resposta = await request(ENDPOINTS.criarRelato, { body: form });
    const relato = normalizarRelato(resposta);
    // a IA diz qual foto mostra melhor o problema (conta a partir de 1)
    const principal = fotos[(resposta?.ia?.foto_principal ?? 1) - 1] || fotos[0];
    return {
      ...relato,
      id: relato.id || idRelato,
      categoria: relato.categoria || categoria, // IA disse "outro": mostra a que o morador escolheu
      fotoUrl: relato.fotoUrl || URL.createObjectURL(principal),
    };
  },

  async listarTasks({ lat, lng }) {
    return normalizarLista(await request(ENDPOINTS.listarTasks, { query: { lat, lng } }));
  },

  async listarResolvidos({ lat, lng }) {
    const lista = normalizarLista(
      await request(ENDPOINTS.listarResolvidos, { query: { status: 'resolvido', lat, lng } })
    );
    // se o backend ignorar o filtro, relato pendente não aparece como resolvido
    return lista.filter((r) => r.status === 'resolvido');
  },

  async confirmarRelato({ relatoId, foto }) {
    const form = new FormData();
    form.append('foto', foto);
    const raw = await request(ENDPOINTS.confirmarRelato, { arg: relatoId, body: form });
    const relato = normalizarRelato(raw.relato || raw);
    const pontos = raw.pontos != null ? normalizarPontos(raw.pontos) : null; // null: a fachada busca
    return { relato, pontos };
  },

  async obterPontos() {
    return normalizarPontos(await request(ENDPOINTS.obterPontos));
  },

  async listarBlog() {
    return normalizarListaBlog(await request(ENDPOINTS.listarBlog));
  },

  async obterRelatorioIA() {
    return normalizarRelatorioIA(await request(ENDPOINTS.obterRelatorioIA));
  },
};
