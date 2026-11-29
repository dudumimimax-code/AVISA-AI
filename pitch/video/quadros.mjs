// Renderiza alguns quadros soltos em out/ para revisar sem renderizar o vídeo todo: node quadros.mjs 100 400 900
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
const quadros = process.argv.slice(2).map(Number);
const serveUrl = await bundle({ entryPoint: fileURLToPath(new URL('./src/index.jsx', import.meta.url)) });
const opts = { serveUrl, browserExecutable: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', chromiumOptions: { gl: 'angle' } };
const composition = await selectComposition({ ...opts, id: 'AvisaApp' });
for (const frame of quadros) {
  await renderStill({ ...opts, composition, frame, output: `out/q${frame}.png`, onBrowserLog: (l) => { if (/Anima/.test(l.text)) console.log(l.text); } });
  console.log('ok', frame);
}
