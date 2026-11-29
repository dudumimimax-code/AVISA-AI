// Sobe o painel (dados/dashboard) junto do `npm run dev` do app, para a aba Painel já abrir.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';

const PASTA = fileURLToPath(new URL('../../dados/dashboard/', import.meta.url));
const VITE = PASTA + 'node_modules/vite/bin/vite.js';

export default function dashboardJunto() {
  return {
    name: 'avisa-dashboard-junto',
    apply: 'serve',
    configureServer(server) {
      // com VITE_DASHBOARD_URL, o painel está em outro endereço: nada a subir aqui
      if (loadEnv(server.config.mode, server.config.envDir, 'VITE_').VITE_DASHBOARD_URL) return;
      if (!server.httpServer) return;

      server.httpServer.once('listening', () => {
        // o Vite reinicia sozinho quando a configuração muda: o painel que já está no ar continua
        if (globalThis.avisaPainel) return;
        const log = server.config.logger;
        if (!existsSync(VITE)) {
          log.warn('Painel não iniciado: rode "npm install" em dados/dashboard e suba o app de novo.');
          return;
        }
        // stdin em pipe: se o app for encerrado à força, o Vite do painel percebe e fecha junto
        const painel = spawn(process.execPath, [VITE, '--host', '--strictPort', '--base', '/painel/'], {
          cwd: PASTA,
          stdio: ['pipe', 'ignore', 'pipe'],
          env: { ...process.env, CI: '' },
        });
        let erro = '';
        painel.stderr.on('data', (d) => (erro += d));
        globalThis.avisaPainel = painel;
        painel.on('exit', (codigo) => {
          globalThis.avisaPainel = null;
          if (!codigo) return;
          if (/already in use/i.test(erro)) log.info('Painel: a porta 5180 já está em uso, usando o que está aberto.');
          else log.warn('Painel parou com erro:\n' + erro);
        });
        log.info('Painel iniciando junto do app (porta 5180).');
        process.once('exit', () => painel.kill());
      });
    },
  };
}
