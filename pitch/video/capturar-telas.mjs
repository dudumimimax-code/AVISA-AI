// Grava as telas reais do app e do painel em PNG para o vídeo (public/telas/).
// O app precisa estar no modo mock (nenhuma chamada paga à IA):
//   npm.cmd --prefix ../../app/avisa-app run dev -- --mode video --port 5190
//   npm.cmd --prefix ../../dados/dashboard run dev
// Depois: node capturar-telas.mjs [urlApp] [urlPainel]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const APP = process.argv[2] || 'http://localhost:5190';
const PAINEL = process.argv[3] || 'http://localhost:5180';
const SAIDA = join(AQUI, 'public', 'telas');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORTA = 9333;
// Centro de Cotia (praça pública), o mesmo CENTRO_COTIA do config.js do app
const GPS = { latitude: -23.6032, longitude: -46.919, accuracy: 10 };
const FOTOS = ['buraco/nivel_2/buraco_03.jpg', 'buraco/nivel_1/buraco_02.jpg', 'buraco/nivel_1/buraco_05.jpg'].map((f) =>
  resolve(AQUI, '../../ia/fotos_teste', f)
);

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(SAIDA, { recursive: true });

const edge = spawn(EDGE, [
  '--headless=new', `--remote-debugging-port=${PORTA}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'avisa-cap-'))}`,
  '--no-first-run', '--hide-scrollbars', '--lang=pt-BR', 'about:blank',
], { stdio: 'ignore' });

let ws;
for (let i = 0; i < 50 && !ws; i++) {
  try {
    const { webSocketDebuggerUrl } = await (await fetch(`http://127.0.0.1:${PORTA}/json/version`)).json();
    ws = new WebSocket(webSocketDebuggerUrl);
  } catch { await espera(200); }
}
await new Promise((r) => ws.addEventListener('open', r, { once: true }));

let seq = 0;
const pendentes = new Map();
const ouvintes = [];
ws.addEventListener('message', ({ data }) => {
  const m = JSON.parse(data);
  if (m.id && pendentes.has(m.id)) {
    const { ok, falha } = pendentes.get(m.id);
    pendentes.delete(m.id);
    m.error ? falha(new Error(m.error.message)) : ok(m.result);
  } else if (m.method) ouvintes.forEach((f) => f(m));
});
const cdp = (method, params = {}, sessionId) =>
  new Promise((ok, falha) => {
    const id = ++seq;
    pendentes.set(id, { ok, falha });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
const evento = (nome) => new Promise((r) => { const f = (m) => { if (m.method === nome) { ouvintes.splice(ouvintes.indexOf(f), 1); r(m); } }; ouvintes.push(f); });

await cdp('Browser.grantPermissions', { permissions: ['geolocation'], origin: APP });
const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' });
const { sessionId: s } = await cdp('Target.attachToTarget', { targetId, flatten: true });
const c = (m, p) => cdp(m, p, s);
await c('Page.enable');
await c('Runtime.enable');
await c('Emulation.setGeolocationOverride', GPS);

async function tela(largura, altura, escala, mobile) {
  await c('Emulation.setDeviceMetricsOverride', { width: largura, height: altura, deviceScaleFactor: escala, mobile });
}
async function ir(url, ms = 1500) {
  const carregou = evento('Page.loadEventFired');
  const { loaderId } = await c('Page.navigate', { url });
  if (loaderId) await carregou; // troca só do #hash não recarrega a página nem dispara o load
  await espera(ms);
}
// Rotas do app (HashRouter): muda só o #, como um clique no menu
async function rota(h, ms) {
  await js(`location.hash = '#${h}'; true`);
  await espera(ms);
}
async function js(expr) {
  const r = await c('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(`${expr}\n${r.exceptionDetails.exception?.description}`);
  return r.result.value;
}
// Clica no primeiro elemento cujo texto contém `texto` (botão ou link)
const clicar = (texto, sel = 'button, a, [role=tab]') =>
  js(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => x.textContent.includes(${JSON.stringify(texto)})); if (!e) throw new Error('não achei: ' + ${JSON.stringify(texto)}); e.scrollIntoView({block:'center'}); e.click(); return true; })()`);
async function foto(nome) {
  const { data } = await c('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SAIDA, nome + '.png'), Buffer.from(data, 'base64'));
  console.log('ok', nome);
}

// ---------- App do cidadão (celular) ----------
await tela(390, 844, 3, true);
await ir(APP + '/#/cadastro', 800);
// Conta de exemplo do mock (a mesma que o botão gov.br de demonstração usa). Nenhum CPF digitado.
await js(`localStorage.clear(); localStorage.setItem('avisa.usuario', JSON.stringify({ id: 'u-govbr-demo', nome: 'Maria da Silva', token: 'mock-u-govbr-demo', cpfCadastrado: true, email: null, foto: null, localizacao: { cep: '06700-000', endereco: 'Centro, Cotia - SP', lat: ${GPS.latitude}, lng: ${GPS.longitude} } })); true`);
await ir(APP + '/?video=1#/inicio', 2000); // recarrega para o app ler a conta
await foto('01-inicio');

await rota('/relatar', 1500);
await clicar('Buraco na rua');
await espera(400);
await foto('02-categoria');
await clicar('Continuar');
await espera(600);
await c('Page.setInterceptFileChooserDialog', { enabled: true });
for (const arquivo of FOTOS) {
  const abriu = evento('Page.fileChooserOpened');
  // clique de verdade (o navegador só abre o seletor de arquivo com gesto do usuário)
  const { x, y } = await js(`(() => { const b = document.querySelector('.btn--photo'); b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  for (const type of ['mousePressed', 'mouseReleased']) await c('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
  const { params } = await abriu;
  await c('DOM.setFileInputFiles', { files: [arquivo], backendNodeId: params.backendNodeId });
  await espera(700);
}
await js(`document.querySelector('details.guia')?.removeAttribute('open'); scrollTo(0, 0); true`);
await espera(400);
await foto('03-fotos');
await clicar('Continuar');
await espera(2500); // GPS + endereço
await foto('04-revisao');
await clicar('Enviar relato');
await espera(250);
await foto('05-analisando');
await espera(2500);
await js('scrollTo(0, 0); true');
await foto('06-resultado');

// Tasks: usa os exemplos do mock, não os relatos reais da planilha (o vídeo conta a história de um buraco)
ouvintes.push((m) => { if (m.method === 'Fetch.requestPaused') c('Fetch.failRequest', { requestId: m.params.requestId, errorReason: 'Failed' }); });
await c('Fetch.enable', { patterns: [{ urlPattern: '*planilha/aguardando*' }] });
// A task de exemplo do buraco ganha a foto do mesmo buraco relatado (no app de verdade ela vem da planilha)
const fotoTask = encodeURI('/@fs/' + FOTOS[0].split('\\').join('/'));
await js(`(() => { const d = JSON.parse(localStorage.getItem('avisa.mock-db')); d.tasks = d.tasks.map((t) => t.id === 'r-101' ? { ...t, fotoUrl: location.origin + ${JSON.stringify(fotoTask)} } : t); localStorage.setItem('avisa.mock-db', JSON.stringify(d)); return true; })()`);
await rota('/tasks', 1000);
for (let i = 0; i < 20 && (await js(`document.body.innerText.includes('Procurando')`)); i++) await espera(500);
await espera(800);
await foto('07-tasks');
const temTask = await js(`(() => { const a = document.querySelector('a[href*="#/tasks/"]'); if (!a) return false; a.click(); return true; })()`);
if (temTask) { await espera(1500); await foto('08-task-detalhe'); }

await rota('/pontos', 1500);
await foto('09-pontos');
await rota('/blog', 2000);
await foto('10-blog');

// ---------- Painel da secretaria (PC) ----------
await tela(1600, 900, 2, false);
await ir(PAINEL + '/', 5000); // mapa e planilha
await foto('20-painel');
try {
  await clicar('Recusados pela IA');
  await espera(1500);
  await foto('21-recusados');
} catch (e) { console.log('sem aba de recusados:', e.message); }

ws.close();
edge.kill();
process.exit(0);
