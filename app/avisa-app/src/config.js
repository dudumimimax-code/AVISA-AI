// ÚNICO lugar para ajustar decisões do grupo. Nada disso fica espalhado pelas telas.
const env = import.meta.env;

// Grupos de rotas que podem ir para o backend de verdade, um de cada vez, no modo 'hibrido'.
export const GRUPOS_API = {
  auth: ['registrar', 'entrar', 'loginGoogle', 'definirCpf'],
  relato: ['criarRelato'],
  tasks: ['listarTasks', 'confirmarRelato'],
  resolvidos: ['listarResolvidos'],
  pontos: ['obterPontos'],
  blog: ['listarBlog', 'obterRelatorioIA'], // aba Blog: carrossel, notícias e relatório de IA
};

export const CONFIG = {
  API_MODE: env.VITE_API_MODE || 'mock', // 'mock' | 'hibrido' | 'http'
  // Só vale no modo 'hibrido': grupos que já existem no backend (o resto fica no mock). Hoje só a IA.
  API_REAL: (env.VITE_API_REAL || 'relato').split(',').map((s) => s.trim()).filter(Boolean),
  API_URL: env.VITE_API_URL || '/api',
  API_FALLBACK_MOCK: (env.VITE_API_FALLBACK_MOCK ?? 'true') === 'true',

  LOCATION_MODE: env.VITE_LOCATION_MODE || 'cep', // 'cep' | 'gps'

  // Login com Google. Sem client id, o app mostra um botão de DEMO (só funciona com mock).
  GOOGLE_CLIENT_ID: env.VITE_GOOGLE_CLIENT_ID || '',

  // Perguntas em aberto do grafo
  CONFIRMACOES_NECESSARIAS: Number(env.VITE_CONFIRMACOES || 3),
  PONTOS_META: Number(env.VITE_PONTOS_META || 5),
  PONTOS_POR_RELATO: 1,
  PONTOS_POR_CONFIRMACAO: 1,
  FOTOS_MINIMO: 3, // exigência do app (a API aceita a partir de 1)
  FOTOS_MAXIMO: 5, // limite da API da IA

  // Aba Blog
  BLOG_INTERVALO_MS: 5000, // o carrossel troca sozinho a cada 5 s
  BLOG_JANELA_PATROCINIO: 3, // no máximo 1 card patrocinado a cada 3 do carrossel

  // Painel de dados (dados/dashboard), que roda como um app separado. Sem a variável: mesma máquina, porta 5180.
  DASHBOARD_URL: env.VITE_DASHBOARD_URL || `http://${globalThis.location?.hostname || 'localhost'}:5180`,

  MOCK_LATENCY_MS: 900,
  CENTRO_COTIA: { lat: -23.6032, lng: -46.919 },
};

// ids usados no app. Se o backend usar outros nomes, ajuste em API_CATEGORIA_IDS.
export const CATEGORIAS = [
  { id: 'buraco', rotulo: 'Buraco na rua' },
  { id: 'descarte', rotulo: 'Lixo jogado' },
  { id: 'esgoto', rotulo: 'Esgoto aberto' },
  { id: 'desmatamento', rotulo: 'Desmatamento ou queimada' },
];

// app -> backend (envio). Ex.: descarte: 'descarte_irregular'
export const API_CATEGORIA_IDS = {
  buraco: 'buraco',
  descarte: 'descarte_irregular', // id usado pela IA (ia/avisa_ia/schema.py)
  esgoto: 'esgoto',
  desmatamento: 'desmatamento',
};

export const NIVEIS = {
  1: { rotulo: 'Nível I', descricao: 'leve' },
  2: { rotulo: 'Nível II', descricao: 'médio' },
  3: { rotulo: 'Nível III', descricao: 'urgente' },
};

// Rotas do backend. Se o FastAPI/Node do grupo usar outros caminhos, mude só aqui.
export const ENDPOINTS = {
  registrar: { method: 'POST', path: () => '/auth/registro' },
  entrar: { method: 'POST', path: () => '/auth/login' },
  loginGoogle: { method: 'POST', path: () => '/auth/google' },
  definirCpf: { method: 'POST', path: () => '/usuarios/me/cpf' }, // quem entrou com Google completa o CPF
  // Enquanto não existe backend, o relato vai direto para a API da IA (ia/README.md).
  // Quando o backend existir, volte para '/relatos' e ele repassa a foto à IA.
  criarRelato: { method: 'POST', path: () => '/analisar' },
  listarTasks: { method: 'GET', path: () => '/tasks' },
  confirmarRelato: { method: 'POST', path: (id) => `/relatos/${id}/confirmacoes` },
  listarResolvidos: { method: 'GET', path: () => '/tasks' }, // com ?status=resolvido
  obterPontos: { method: 'GET', path: () => '/pontos/me' }, // quem é o usuário vem do token, não da URL
  listarBlog: { method: 'GET', path: () => '/blog/noticias' },
  obterRelatorioIA: { method: 'GET', path: () => '/blog/relatorio' },
};
