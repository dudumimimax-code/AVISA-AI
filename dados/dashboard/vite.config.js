import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import explicarPlugin from './servidor/explicar.mjs';

export default defineConfig(({ mode }) => ({
  // LLM_* ficam só no servidor (sem prefixo VITE_, não vão para o navegador).
  plugins: [react(), explicarPlugin(loadEnv(mode, process.cwd(), 'LLM_'))],
  // Caminhos relativos: no GitHub Pages o painel fica em .../AVISA-AI/painel/
  base: './',
  // A base simulada fica em dados/, um nível acima do dashboard.
  server: { port: 5180, fs: { allow: ['..'] } },
}));
