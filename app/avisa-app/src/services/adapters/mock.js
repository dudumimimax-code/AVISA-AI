// Backend falso que roda no navegador. Mantém o app inteiro funcionando
// sem internet (demo segura) e serve de "especificação viva" do contrato.
import { CONFIG, CATEGORIAS } from '../../config';
import { load, save } from '../storage';
import { normalizarRelato, normalizarPontos, normalizarLista, normalizarUsuario, normalizarListaBlog, normalizarRelatorioIA } from '../mappers';
import { ApiError } from './http';
import { cpfValido, soDigitos } from '../cpf';
import { senhaValida } from '../validacao';

// Distância em metros entre dois pontos (fórmula de haversine).
function metrosEntre(lat1, lng1, lat2, lng2) {
  const rad = (g) => (g * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return Math.round(12742000 * Math.asin(Math.sqrt(a)));
}

async function buscarReaisAguardando() {
  try {
    const r = await fetch(new URL('planilha/aguardando', document.baseURI));
    if (!r.ok) return null;
    return (await r.json()).relatos;
  } catch {
    return null;
  }
}

const wait = (ms = CONFIG.MOCK_LATENCY_MS) => new Promise((r) => setTimeout(r, ms));

const SEED_TASKS = [
  { id: 'r-101', categoria: 'buraco', nivel: 2, veracidade: 0.91, confirmacoes: 1, endereco: 'Rua das Acácias, 120', distanciaM: 180 },
  { id: 'r-102', categoria: 'descarte', nivel: 1, veracidade: 0.84, confirmacoes: 2, endereco: 'Av. Prefeito Lacerda, esquina com Rua 7', distanciaM: 340 },
  { id: 'r-103', categoria: 'esgoto', nivel: 3, veracidade: 0.88, confirmacoes: 0, endereco: 'Estrada do Jaguari, km 2', distanciaM: 620 },
  { id: 'r-104', categoria: 'desmatamento', nivel: 3, veracidade: 0.79, confirmacoes: 1, endereco: 'Rua dos Ipês, final', distanciaM: 910 },
  { id: 'r-105', categoria: 'buraco', nivel: 1, veracidade: 0.93, confirmacoes: 2, endereco: 'Rua Dona Ana, 45', distanciaM: 1200 },
].map((r) => ({ ...r, status: 'aguardando_confirmacao', protocolo: `COTIA-2026-${r.id.slice(2).padStart(6, '0')}` }));

// Exemplos fixos para a aba "Resolvidos" (no backend real, quem marca é a prefeitura).
const SEED_RESOLVIDOS = [
  { id: 'r-090', categoria: 'buraco', nivel: 3, endereco: 'Rua José Félix, 210', distanciaM: 420, resolvidoEm: '2026-11-26' },
  { id: 'r-087', categoria: 'descarte', nivel: 2, endereco: 'Rua das Palmeiras, 58', distanciaM: 750, resolvidoEm: '2026-11-23' },
  { id: 'r-081', categoria: 'esgoto', nivel: 3, endereco: 'Travessa São João, 12', distanciaM: 1400, resolvidoEm: '2026-11-19' },
].map((r) => ({ ...r, status: 'resolvido', protocolo: `COTIA-2026-${r.id.slice(2).padStart(6, '0')}` }));

// Aba Blog. Notícias REAIS da Prefeitura de Cotia (cotia.sp.gov.br/noticias, lidas em 28/11/2026), com link.
// As fotos são ilustrativas, de Cotia, do Wikimedia Commons (licenças livres, crédito no card).
// Os patrocinados são FICTÍCIOS (exemplos para mostrar a parceiros). `destaque: true` entra no carrossel.
const SEED_BLOG = [
  { id: 'b-natal', tipo: 'noticia', destaque: true, titulo: 'Luzes, magia e espetáculo: confira a programação do Natal dos Sonhos 2026 em Cotia', fonte: 'Prefeitura de Cotia', data: '2026-11-27', url: 'https://cotia.sp.gov.br/luzes-magia-e-espetaculo-confira-a-programacao-do-natal-dos-sonhos-2026-em-cotia/', imagem: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1f/Pra%C3%A7a_da_Matriz%2C_Cotia_01.jpg/960px-Pra%C3%A7a_da_Matriz%2C_Cotia_01.jpg', credito: 'Foto ilustrativa: Dornicke, CC BY-SA 4.0' },
  { id: 'p-churrasco', tipo: 'patrocinador', destaque: true, titulo: 'Junte 5 pontos e ganhe um rodízio na Churrascaria Parceira', fonte: 'Churrascaria Parceira', data: '2026-11-27' },
  { id: 'b-onibus', tipo: 'noticia', destaque: true, titulo: 'Cotia abre consulta com indústrias e grandes empresas para planejar a nova concessão de ônibus', fonte: 'Prefeitura de Cotia', data: '2026-11-27', url: 'https://cotia.sp.gov.br/cotia-abre-consulta-com-industrias-e-grandes-empresas-para-planejar-a-nova-concessao-de-onibus/', imagem: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/10/Vista_de_Cotia.JPG/960px-Vista_de_Cotia.JPG', credito: 'Foto ilustrativa: Victor Lopes, CC BY-SA 3.0' },
  { id: 'b-romaria', tipo: 'noticia', destaque: true, titulo: 'Fim de semana terá a 69ª Romaria de Cotia a Pirapora do Bom Jesus', fonte: 'Prefeitura de Cotia', data: '2026-11-26', url: 'https://cotia.sp.gov.br/fim-de-semana-tera-a-69a-romaria-de-cotia-a-pirapora-do-bom-jesus/', imagem: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2d/Igreja_de_Nossa_Senhora_do_Monte_Serrate%2C_Cotia_01.jpg/960px-Igreja_de_Nossa_Senhora_do_Monte_Serrate%2C_Cotia_01.jpg', credito: 'Foto ilustrativa: Dornicke, CC BY-SA 4.0' },
  { id: 'p-pizza', tipo: 'patrocinador', destaque: true, titulo: 'Confirme 8 relatos de vizinhos e ganhe 20% no rodízio da Pizzaria Parceira', fonte: 'Pizzaria Parceira', data: '2026-11-26' },
  { id: 'b-avisa', tipo: 'avisa', selo: 'AVISA.AÍ', destaque: true, titulo: 'Piloto no ar: moradores já relatam problemas de Cotia com fotos validadas pela IA', fonte: 'AVISA.AÍ', data: '2026-11-28' },
  { id: 'b-mae', tipo: 'noticia', titulo: 'Cotia abre inscrições para o Programa Mãe Cotiana', fonte: 'Prefeitura de Cotia', data: '2026-11-27', url: 'https://cotia.sp.gov.br/cotia-abre-inscricoes-para-o-programa-mae-cotiana/', imagem: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/32/Onda_de_bambus_-_Parque_Cemucam.JPG/960px-Onda_de_bambus_-_Parque_Cemucam.JPG', credito: 'Foto ilustrativa: Shayene Ricci, CC BY-SA 3.0' },
  { id: 'p-atacado', tipo: 'patrocinador', titulo: 'Faça 10 relatos e ganhe R$ 20 em compras no Atacado Parceiro', fonte: 'Atacado Parceiro', data: '2026-11-26' },
  { id: 'b-estagio', tipo: 'noticia', titulo: '"Terça do Estágio" oferece orientação e vagas de estágio e Jovem Aprendiz para estudantes de Cotia', fonte: 'Prefeitura de Cotia', data: '2026-11-26', url: 'https://cotia.sp.gov.br/terca-do-estagio-oferece-orientacao-e-oportunidade-de-estagios-e-jovem-aprendiz-para-estudantes-de-cotia/', imagem: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b1/Barragem_da_Gra%C3%A7a_01.JPG/960px-Barragem_da_Gra%C3%A7a_01.JPG', credito: 'Foto ilustrativa: Victor Lopes, CC BY-SA 4.0' },
  { id: 'p-mercado', tipo: 'patrocinador', titulo: 'Faça 5 relatos e ganhe 10% de desconto no Mercado do Bairro', fonte: 'Mercado do Bairro', data: '2026-11-25' },
  { id: 'b-pcd', tipo: 'noticia', titulo: 'Edital de Chamamento Público nº 08/2026 do SINPcD está aberto', fonte: 'Prefeitura de Cotia', data: '2026-11-25', url: 'https://cotia.sp.gov.br/edital-de-chamamento-publico-no-08-2026-sinpcd/', imagem: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/Bairro_da_Gra%C3%A7a_-_Morro_Grande_%28Cotia%29_01.jpg/960px-Bairro_da_Gra%C3%A7a_-_Morro_Grande_%28Cotia%29_01.jpg', credito: 'Foto ilustrativa: Dornicke, CC BY-SA 4.0' },
];

const SEED_RELATORIO = {
  chamada: 'Como está Cotia este mês',
  titulo: '8 em cada 10 problemas relatados em Cotia já foram resolvidos',
  resumo: 'Buraco segue como o problema mais relatado, e Caucaia do Alto concentra quase o dobro de relatos do segundo bairro.',
  periodo: 'dez 2025 a nov 2026',
  // números da base simulada (dados/base_simulada.json), contando só os relatos validados
  total: 146,
  resolvidos: 121,
  urgentes: 34,
  em_atendimento: 15,
  percepcoes: [
    { icone: 'buraco', texto: 'Buraco é o problema mais relatado: 54 dos 146 relatos (37%), a maioria em Caucaia do Alto.' },
    { icone: 'local', texto: 'O descarte irregular se concentra no Parque Miguel Mirizola, e o esgoto, no Jardim Sandra.' },
    { icone: 'alerta', alerta: true, texto: '1 em cada 4 relatos é urgente (nível III) e precisa de resposta rápida da prefeitura.' },
  ],
  categorias: [
    { rotulo: 'Buraco', total: 54 },
    { rotulo: 'Descarte irregular', total: 39 },
    { rotulo: 'Esgoto', total: 31 },
    { rotulo: 'Desmatamento e queimadas', total: 22 },
  ],
  bairros: [
    { nome: 'Caucaia do Alto', total: 44 },
    { nome: 'Parque Miguel Mirizola', total: 23 },
    { nome: 'Jardim Sandra', total: 22 },
    { nome: 'Ressaca', total: 12 },
    { nome: 'Portão', total: 9 },
  ],
  patrocinio: 'Relatório apoiado pelo Mercado Parceiro, que doa as cestas básicas',
};

const NIVEL_POR_CATEGORIA = { buraco: 2, descarte: 1, esgoto: 3, desmatamento: 3 };

function db() {
  let d = load('mock-db', null);
  if (!d) {
    d = { tasks: SEED_TASKS, pontos: {}, confirmadas: {}, seq: 200 };
    save('mock-db', d);
  }
  return d;
}
const persist = (d) => save('mock-db', d);
// hash só para o MOCK. No backend real use HMAC com segredo (veja docs/CONTRATO_AUTH.md).
const hashFraco = (t) => [...t].reduce((h, c) => ((h << 5) - h + c.charCodeAt(0)) | 0, 7).toString(36);
const garantirContas = (d) => {
  d.contas = d.contas || {};
  d.cpfs = d.cpfs || {};
  d.cpfOk = d.cpfOk || {};
  return d;
};
// Contagem separada de relatos e confirmações, para as recompensas dos parceiros.
const contar = (d, uid, campo) => {
  d.contagem = d.contagem || {};
  const c = (d.contagem[uid] = d.contagem[uid] || { relatos: 0, confirmacoes: 0 });
  c[campo] += 1;
};
const pontosDe = (d, uid) =>
  normalizarPontos({ total: d.pontos[uid] || 0, ...(d.contagem?.[uid] || { relatos: 0, confirmacoes: 0 }) });

export const mock = {
  // Simula as regras que o backend real deve aplicar. Guarda só hashes, nunca CPF ou senha em texto.
  // Acesso simples por CPF (demonstração): CPF novo cria a conta, CPF conhecido entra nela.
  // No backend real isso NÃO basta para provar identidade: quem prova é o gov.br (loginGovBr).
  async entrarComCpf({ nome, cpf }) {
    await wait(500);
    const d = garantirContas(db());
    if (!cpfValido(cpf)) throw new ApiError('CPF inválido. Confira os números.', 422);
    const h = hashFraco(soDigitos(cpf));
    let id = d.cpfs[h];
    if (!id) {
      if (String(nome || '').trim().length < 2) throw new ApiError('Conta nova: diga seu nome.', 422);
      id = `u-${Date.now().toString(36)}`;
      d.cpfs[h] = id;
      d.cpfOk[id] = true;
      d.nomes = { ...(d.nomes || {}), [id]: String(nome).trim() };
      persist(d);
    }
    return normalizarUsuario({ id, nome: d.nomes?.[id] || String(nome || '').trim() || 'Cidadão', token: `mock-${id}`, cpfCadastrado: true });
  },

  // Simula o retorno do gov.br: nome e CPF já vêm conferidos pelo governo.
  async loginGovBr() {
    await wait(700);
    return normalizarUsuario({ id: 'u-govbr-demo', nome: 'Maria da Silva', token: 'mock-u-govbr-demo', cpfCadastrado: true });
  },

  async registrar({ nome, email, cpf, senha }) {
    await wait(700);
    const d = garantirContas(db());
    const em = String(email).trim().toLowerCase();
    if (!cpfValido(cpf)) throw new ApiError('CPF inválido. Confira os números.', 422);
    if (!senhaValida(senha)) throw new ApiError('A senha precisa de 8 caracteres, uma letra e um número.', 422);
    if (d.contas[em]) throw new ApiError('Este e-mail já tem cadastro. Tente entrar.', 409);
    const h = hashFraco(soDigitos(cpf));
    if (d.cpfs[h]) throw new ApiError('Este CPF já está cadastrado em outra conta.', 409);
    const id = `u-${Date.now().toString(36)}`;
    d.contas[em] = { id, nome, email: em, senha: hashFraco(senha) };
    d.cpfs[h] = id;
    d.cpfOk[id] = true;
    persist(d);
    return normalizarUsuario({ id, nome, email: em, token: `mock-${id}`, cpfCadastrado: true });
  },

  async entrar({ email, senha }) {
    await wait(600);
    const d = garantirContas(db());
    const c = d.contas[String(email).trim().toLowerCase()];
    // mesma mensagem para e-mail inexistente e senha errada (não revela quais e-mails existem)
    if (!c || c.senha !== hashFraco(senha)) throw new ApiError('E-mail ou senha incorretos.', 401);
    return normalizarUsuario({ id: c.id, nome: c.nome, email: c.email, token: `mock-${c.id}`, cpfCadastrado: true });
  },

  // Aceita qualquer credencial do Google. A conta nasce SEM CPF: o app pede na tela "Completar cadastro".
  async loginGoogle() {
    await wait(500);
    let uid = load('mock-uid', null);
    if (!uid) {
      uid = `u-${Date.now().toString(36)}`;
      save('mock-uid', uid);
    }
    const d = garantirContas(db());
    return normalizarUsuario({ id: uid, nome: 'Cidadão Demo', email: 'demo@gmail.com', token: `mock-${uid}`, cpfCadastrado: Boolean(d.cpfOk[uid]) });
  },

  async definirCpf({ usuarioId, cpf }) {
    await wait(600);
    const d = garantirContas(db());
    if (!cpfValido(cpf)) throw new ApiError('CPF inválido. Confira os números.', 422);
    const h = hashFraco(soDigitos(cpf));
    if (d.cpfs[h] && d.cpfs[h] !== usuarioId) throw new ApiError('Este CPF já está cadastrado em outra conta.', 409);
    d.cpfs[h] = usuarioId;
    d.cpfOk[usuarioId] = true;
    persist(d);
    return { cpfCadastrado: true };
  },

  async criarRelato({ usuarioId, fotos, categoria, localizacao }) {
    await wait(); // "a IA está analisando"
    const d = db();
    d.seq += 1;
    const relato = normalizarRelato({
      id: `r-${d.seq}`,
      categoria,
      nivel: NIVEL_POR_CATEGORIA[categoria] ?? 2,
      veracidade: 0.82 + (d.seq % 15) / 100,
      status: 'aguardando_confirmacao',
      protocolo: `COTIA-2026-${String(d.seq).padStart(6, '0')}`,
      confirmacoes: 0,
      endereco: localizacao?.endereco || 'Próximo a você',
      fotoUrl: fotos?.[0] ? URL.createObjectURL(fotos[0]) : null,
    });
    d.pontos[usuarioId] = (d.pontos[usuarioId] || 0) + CONFIG.PONTOS_POR_RELATO;
    contar(d, usuarioId, 'relatos');
    persist(d);
    return { ...relato, simulado: true };
  },

  // Usado pela fachada no modo híbrido (relato real, pontos ainda falsos).
  async creditarPonto(usuarioId, quantidade) {
    const d = db();
    d.pontos[usuarioId] = (d.pontos[usuarioId] || 0) + quantidade;
    contar(d, usuarioId, 'relatos'); // chamado só para relato aceito pela IA
    persist(d);
  },

  // Só relatos reais que a IA mandou para os vizinhos (planilha, via vite.planilha.js). Sem planilha
  // (sem internet ou no build), usa os exemplos. As confirmações ainda ficam neste aparelho.
  async listarTasks({ usuarioId, lat, lng }) {
    const d = db();
    d.extras = d.extras || {};
    let lista = await buscarReaisAguardando();
    if (lista) {
      lista = lista.map((r) => ({
        ...r,
        status: 'aguardando_confirmacao',
        confirmacoes: Math.max(r.confirmacoes, d.extras[r.id] || 0),
        distanciaM: lat != null && lng != null ? metrosEntre(lat, lng, r.lat, r.lng) : null,
      }));
      lista.sort((a, b) => (a.distanciaM ?? 1e9) - (b.distanciaM ?? 1e9));
      d.reais = Object.fromEntries(lista.map((r) => [r.id, r]));
      persist(d);
    } else {
      await wait(300);
      lista = d.tasks;
    }
    const feitas = d.confirmadas[usuarioId] || [];
    return lista
      .filter((t) => !feitas.includes(t.id))
      .map((t) => ({ ...normalizarRelato(t), lat: t.lat ?? null, lng: t.lng ?? null, descricao: t.descricao ?? null, criadoEm: t.criado_em ?? null }))
      .filter((t) => t.status !== 'confirmado');
  },

  async listarResolvidos() {
    await wait(300);
    // `simulado` faz a tela avisar que são dados de demonstração
    return normalizarLista(SEED_RESOLVIDOS).map((r) => ({ ...r, simulado: true }));
  },

  async confirmarRelato({ usuarioId, relatoId }) {
    await wait(700);
    const d = db();
    const real = d.reais?.[relatoId];
    if (real) {
      // relato real: conta a confirmação neste aparelho (a planilha ainda não recebe confirmações)
      d.extras = d.extras || {};
      d.extras[relatoId] = Math.max(real.confirmacoes, d.extras[relatoId] || 0) + 1;
      real.confirmacoes = d.extras[relatoId];
      if (real.confirmacoes >= CONFIG.CONFIRMACOES_NECESSARIAS) real.status = 'confirmado';
    }
    const t = real || d.tasks.find((x) => x.id === relatoId);
    if (!t) throw new Error('Relato não encontrado');
    if (!real) t.confirmacoes += 1;
    if (t.confirmacoes >= CONFIG.CONFIRMACOES_NECESSARIAS) t.status = 'confirmado';
    d.confirmadas[usuarioId] = [...(d.confirmadas[usuarioId] || []), relatoId];
    d.pontos[usuarioId] = (d.pontos[usuarioId] || 0) + CONFIG.PONTOS_POR_CONFIRMACAO;
    contar(d, usuarioId, 'confirmacoes');
    persist(d);
    return { relato: normalizarRelato(t), pontos: pontosDe(d, usuarioId) };
  },

  async obterPontos(usuarioId) {
    await wait(150);
    return pontosDe(db(), usuarioId);
  },

  async listarBlog() {
    await wait(300);
    // `simulado` faz a tela avisar que são notícias de exemplo
    return normalizarListaBlog(SEED_BLOG).map((n) => ({ ...n, simulado: true }));
  },

  async obterRelatorioIA() {
    await wait(300);
    return { ...normalizarRelatorioIA(SEED_RELATORIO), simulado: true };
  },
};

export const _categoriasValidas = CATEGORIAS.map((c) => c.id);
