import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import dashboardJunto from './vite.dashboard';
import planilhaTasks from './vite.planilha';

// O proxy evita problema de CORS: o app chama /api/... e o Vite repassa ao backend.
// Se o backend do grupo estiver em outra porta, mude VITE_PROXY_TARGET no .env
export default defineConfig(({ mode }) => ({
  plugins: [react(), dashboardJunto(), planilhaTasks()],
  // Caminhos relativos: o build funciona no GitHub Pages (https://usuario.github.io/AVISA-AI/).
  base: './',
  server: {
    // Libera o link do túnel (cloudflared) para testar no celular fora da rede local.
    allowedHosts: ['.trycloudflare.com'],
    // o limite de Cotia (dados/limite) fica fora da pasta do app
    fs: { allow: ['../..'] },
    // No celular, abrir a câmera põe a página em segundo plano e derruba a conexão de recarga do Vite;
    // na volta ele recarregava a página e a foto recém-tirada se perdia. O iniciar-celular.mjs desliga isso.
    hmr: process.env.AVISA_SEM_HMR ? false : undefined,
    proxy: {
      // Painel no mesmo endereço do app: um túnel só basta para o celular abrir os dois.
      '/painel/': { target: 'http://localhost:5180', changeOrigin: true, ws: true },
      '/api': {
        target: process.env.VITE_PROXY_TARGET || 'http://localhost:8000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
        // Backend desligado: avisa o app, para o VITE_API_FALLBACK_MOCK funcionar também pelo proxy.
        configure: (proxy) => {
          proxy.on('error', (_erro, _req, res) => {
            if (res.writeHead && !res.headersSent) res.writeHead(503, { 'x-avisa-sem-backend': '1' }).end();
          });
        },
      },
    },
  },
}));
