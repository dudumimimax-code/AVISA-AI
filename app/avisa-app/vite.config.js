import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// O proxy evita problema de CORS: o app chama /api/... e o Vite repassa ao backend.
// Se o backend do grupo estiver em outra porta, mude VITE_PROXY_TARGET no .env
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: process.env.VITE_PROXY_TARGET || 'http://localhost:8000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
}));
