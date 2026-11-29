// Relatos reais que precisam de vizinhos, lidos da planilha Google pelo servidor do app (só no `npm run dev`).
// A chave de leitura vem de dados/dashboard/.env e fica no PC: o celular recebe só os campos abaixo.
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';

const PASTA_PAINEL = fileURLToPath(new URL('../../dados/dashboard/', import.meta.url));
const ID_SEGURO = /^[A-Za-z0-9_-]{1,64}$/;

export default function planilhaTasks() {
  return {
    name: 'avisa-planilha-tasks',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv(server.config.mode, PASTA_PAINEL, 'VITE_PLANILHA_');
      server.middlewares.use('/planilha/aguardando', async (_req, res) => {
        const responder = (codigo, corpo) => {
          res.statusCode = codigo;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(JSON.stringify(corpo));
        };
        if (!env.VITE_PLANILHA_URL || !env.VITE_PLANILHA_CHAVE) return responder(503, { erro: 'planilha desligada' });
        try {
          const url = new URL(env.VITE_PLANILHA_URL);
          url.searchParams.set('chave', env.VITE_PLANILHA_CHAVE);
          const corpo = await (await fetch(url)).json(); // o fetch do Node segue o redirecionamento do Apps Script
          if (!corpo.ok) return responder(502, { erro: corpo.erro || 'planilha recusou' });
          const relatos = corpo.relatos
            .filter((r) => r.id && r.status === 'aguardando' && Number(r.lat) && Number(r.lon))
            .map((r) => ({
              id: String(r.id),
              categoria: r.categoria,
              nivel: r.nivel,
              lat: Number(r.lat),
              lng: Number(r.lon),
              protocolo: r.protocolo,
              criado_em: r.criado_em,
              confirmacoes: Number(r.confirmacoes) || 0,
              descricao: r.justificativa || null,
              fotoUrl: ID_SEGURO.test(String(r.id)) ? `/api/fotos/${r.id}.jpg` : null,
            }));
          responder(200, { relatos });
        } catch (e) {
          responder(502, { erro: 'planilha fora do ar' });
        }
      });
    },
  };
}
