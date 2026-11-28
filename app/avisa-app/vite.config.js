import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import dashboardJunto from './vite.dashboard';

// O proxy evita problema de CORS: o app chama /api/... e o Vite repassa ao backend.
// Se o backend do grupo estiver em outra porta, mude VITE_PROXY_TARGET no .env
export default defineConfig(({ mode }) => ({
  plugins: [react(), dashboardJunto()],
  server: {
    proxy: {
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
