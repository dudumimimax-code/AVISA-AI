import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Caminhos relativos: no GitHub Pages o painel fica em .../AVISA-AI/painel/
  base: './',
  // A base simulada fica em dados/, um nível acima do dashboard.
  server: { port: 5180, fs: { allow: ['..'] } },
});
