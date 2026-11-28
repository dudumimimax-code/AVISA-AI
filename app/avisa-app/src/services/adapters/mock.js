// Backend falso que roda no navegador. Mantém o app inteiro funcionando
// sem internet (demo segura) e serve de "especificação viva" do contrato.
import { CONFIG, CATEGORIAS } from '../../config';
import { load, save } from '../storage';
import { normalizarRelato, normalizarPontos, normalizarLista, normalizarUsuario, normalizarListaBlog, normalizarRelatorioIA } from '../mappers';
import { ApiError } from './http';
import { cpfValido, soDigitos } from '../cpf';
import { senhaValida } from '../validacao';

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

// Aba Blog. Títulos de exemplo. `destaque: true` entra no carrossel; o resto vai em "Mais notícias".
// Os números do relatório vêm de dados/base_simulada.csv (343 relatos, dez/2025 a nov/2026).
const SEED_BLOG = [
  { id: 'b-1', tipo: 'noticia', destaque: true, titulo: 'Mutirão de manutenção de vias começa na próxima semana', fonte: 'Prefeitura de Cotia', data: '2026-11-27' },
  { id: 'b-2', tipo: 'patrocinador', destaque: true, titulo: 'Junte 5 pontos e retire sua cesta básica no Mercado Parceiro', fonte: 'Mercado Parceiro', data: '2026-11-26' },
  { id: 'b-3', tipo: 'avisa', selo: 'Resolvido', destaque: true, titulo: 'Resolvido no Portão: buraco fechado 14 dias depois do relato', fonte: 'AVISA.AÍ', data: '2025-12-19' },
  { id: 'b-4', tipo: 'noticia', destaque: true, titulo: 'Alerta de chuva forte: evite áreas alagáveis no fim de semana', fonte: 'Defesa Civil de Cotia', data: '2026-11-28' },
  { id: 'b-5', tipo: 'noticia', titulo: 'Coleta de volumosos tem novo calendário por bairro', fonte: 'Prefeitura de Cotia', data: '2026-11-25' },
  { id: 'b-6', tipo: 'patrocinador', titulo: 'Mercado Parceiro doa 50 cestas para quem relata', fonte: 'Mercado Parceiro', data: '2026-11-24' },
  { id: 'b-7', tipo: 'avisa', titulo: '270 problemas resolvidos desde dezembro', fonte: 'AVISA.AÍ', data: '2026-11-28' },
];

const SEED_RELATORIO = {
  chamada: 'Como está Cotia este mês',
  titulo: '8 em cada 10 problemas relatados em Cotia já foram resolvidos',
  resumo: 'Buraco segue como o problema mais relatado, e Caucaia do Alto concentra quase o dobro de relatos do segundo bairro.',
  periodo: 'dez 2025 a nov 2026',
  total: 343,
  resolvidos: 270,
  urgentes: 84,
  em_atendimento: 13,
  percepcoes: [
    { icone: 'buraco', texto: 'Buraco é o problema mais relatado: 123 dos 343 relatos (36%).' },
    { icone: 'local', texto: 'Caucaia do Alto concentra 61 relatos, quase o dobro de Ressaca, o segundo bairro (37).' },
    { icone: 'alerta', alerta: true, texto: '1 em cada 4 relatos é urgente (nível III) e precisa de resposta rápida da prefeitura.' },
  ],
  categorias: [
    { rotulo: 'Buraco', total: 123 },
    { rotulo: 'Descarte irregular', total: 92 },
    { rotulo: 'Esgoto', total: 68 },
    { rotulo: 'Desmatamento e queimadas', total: 60 },
  ],
  bairros: [
    { nome: 'Caucaia do Alto', total: 61 },
    { nome: 'Ressaca', total: 37 },
    { nome: 'Portão', total: 36 },
    { nome: 'Jardim Sandra', total: 35 },
    { nome: 'Parque Miguel Mirizola', total: 35 },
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
const pontosDe = (d, uid) => normalizarPontos({ total: d.pontos[uid] || 0 });

export const mock = {
  // Simula as regras que o backend real deve aplicar. Guarda só hashes, nunca CPF ou senha em texto.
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
    persist(d);
    return { ...relato, simulado: true };
  },

  // Usado pela fachada no modo híbrido (relato real, pontos ainda falsos).
  async creditarPonto(usuarioId, quantidade) {
    const d = db();
    d.pontos[usuarioId] = (d.pontos[usuarioId] || 0) + quantidade;
    persist(d);
  },

  async listarTasks({ usuarioId }) {
    await wait(300);
    const d = db();
    const feitas = d.confirmadas[usuarioId] || [];
    return normalizarLista(d.tasks.filter((t) => t.status !== 'confirmado' && !feitas.includes(t.id)));
  },

  async listarResolvidos() {
    await wait(300);
    // `simulado` faz a tela avisar que são dados de demonstração
    return normalizarLista(SEED_RESOLVIDOS).map((r) => ({ ...r, simulado: true }));
  },

  async confirmarRelato({ usuarioId, relatoId }) {
    await wait(700);
    const d = db();
    const t = d.tasks.find((x) => x.id === relatoId);
    if (!t) throw new Error('Relato não encontrado');
    t.confirmacoes += 1;
    if (t.confirmacoes >= CONFIG.CONFIRMACOES_NECESSARIAS) t.status = 'confirmado';
    d.confirmadas[usuarioId] = [...(d.confirmadas[usuarioId] || []), relatoId];
    d.pontos[usuarioId] = (d.pontos[usuarioId] || 0) + CONFIG.PONTOS_POR_CONFIRMACAO;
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
