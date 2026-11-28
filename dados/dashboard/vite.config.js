import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // A base simulada fica em dados/, um nível acima do dashboard.
  server: { port: 5180, fs: { allow: ['..'] } },
});
