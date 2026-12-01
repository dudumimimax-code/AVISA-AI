// ÚNICO lugar para ajustar decisões do grupo. Nada disso fica espalhado pelas telas.
const env = import.meta.env;

// Grupos de rotas que podem ir para o backend de verdade, um de cada vez, no modo 'hibrido'.
export const GRUPOS_API = {
  auth: ['registrar', 'entrar', 'loginGoogle', 'definirCpf', 'entrarComCpf', 'loginGovBr'],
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
  // gov.br (Login Único): enquanto o backend não estiver credenciado, o botão entra numa conta de exemplo.
  GOVBR_REAL: env.VITE_GOVBR_REAL === 'true',

  // Perguntas em aberto do grafo
  CONFIRMACOES_NECESSARIAS: Number(env.VITE_CONFIRMACOES || 10), // 10 vizinhos: valida com segurança
  RAIO_CONFIRMACAO_M: Number(env.VITE_RAIO_CONFIRMACAO || 150), // distância máxima do problema para confirmar
  PONTOS_META: Number(env.VITE_PONTOS_META || 5),
  PONTOS_POR_RELATO: 1,
  PONTOS_POR_CONFIRMACAO: 1,
  FOTOS_MINIMO: 3, // exigência do app (a API aceita a partir de 1)
  FOTOS_MAXIMO: 5, // limite da API da IA

  // Aba Blog
  BLOG_INTERVALO_MS: 5000, // o carrossel troca sozinho a cada 5 s
  BLOG_JANELA_PATROCINIO: 3, // no máximo 1 card patrocinado a cada 3 do carrossel

  // Painel de dados (dados/dashboard), que roda como um app separado. Sem a variável: /painel/ no endereço do app
  // (no `npm run dev` o Vite repassa para a porta 5180).
  DASHBOARD_URL: env.VITE_DASHBOARD_URL || './painel/',

  // Protótipo: mapas e boas-vindas misturam relatos de exemplo (dados/base_simulada.json) com os reais.
  // Produto final: VITE_RELATOS_EXEMPLO=false e só os relatos reais aparecem e "pingam".
  RELATOS_EXEMPLO: (env.VITE_RELATOS_EXEMPLO ?? 'true') === 'true',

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

// O que a IA aceita em cada categoria (mesmos critérios do prompt em ia/avisa_ia/classificador.py).
// Aparece antes das fotos, para a pessoa saber o que fotografar.
export const GUIA_CATEGORIA = {
  buraco: {
    vale: ['Buraco, cratera ou afundamento no meio da rua, na calçada ou na estrada', 'Onde carros ou pessoas passam, atrapalhando o caminho'],
    naoVale: ['Rachadura, remendo ou desgaste do asfalto', 'Buraco em quintal, terreno, gramado ou obra sinalizada'],
  },
  descarte: {
    vale: ['Lixo, entulho, móveis ou restos de obra jogados em calçada, rua, terreno ou beira de rio', 'Lixo queimado também conta aqui'],
    naoVale: ['Lixo ensacado esperando a coleta, no dia certo', 'Uma embalagem solta no chão'],
  },
  esgoto: {
    vale: ['Esgoto a céu aberto, cano de esgoto estourado ou bueiro transbordando', 'Água escura, com espuma ou dejetos: mostre de onde ela sai'],
    naoVale: ['Poça de chuva, vazamento de água limpa ou córrego limpo', 'Problema dentro da sua casa'],
  },
  desmatamento: {
    vale: ['Árvores cortadas, mata derrubada', 'Queimada em mato, árvores ou pasto'],
    naoVale: ['Poda de árvore feita pela prefeitura', 'Lixo queimando (escolha "Lixo jogado")'],
  },
};

// Recompensas de patrocinadores (monetização). Nomes GENÉRICOS de propósito: troque pelo parceiro real
// só depois de um acordo. `conta`: 'relatos' ou 'confirmacoes'; `meta`: quantos para liberar.
// Parceiros de EXEMPLO (nomes genéricos, sem marca real): mostram a quem contrata o AVISA.AÍ que patrocínio
// é uma fonte de renda prevista. Na tela, marcados como exemplo.
export const RECOMPENSAS = [
  { id: 'rodizio', parceiro: 'Pizzaria Parceira', premio: 'Rodízio com 20% de desconto', conta: 'confirmacoes', meta: 8 },
  { id: 'supermercado', parceiro: 'Supermercado Parceiro', premio: '10% de desconto na compra do mês', conta: 'relatos', meta: 5 },
  { id: 'mercearia', parceiro: 'Mercearia Parceira', premio: 'Cupom de R$ 15 em compras', conta: 'relatos', meta: 10 },
];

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
  entrarComCpf: { method: 'POST', path: () => '/auth/cpf' },
  loginGovBr: { method: 'POST', path: () => '/auth/govbr' }, // recebe o code do gov.br (OAuth do Login Único)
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
