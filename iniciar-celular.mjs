// Sobe a IA, o app (com o painel) e o túnel do Cloudflare, e mostra o link para abrir no celular.
//
//   node iniciar-celular.mjs               tudo, com o túnel (o link fica público enquanto estiver aberto)
//   node iniciar-celular.mjs --sem-tunel   só no PC, para ensaiar em http://localhost:5173
//
// Ctrl+C encerra tudo. Chaves e ajustes ficam em ia/.env (veja ia/.env.example), fora do Git.
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('./', import.meta.url));
const IA = join(RAIZ, 'ia');
const APP = join(RAIZ, 'app', 'avisa-app');
const SEM_TUNEL = process.argv.includes('--sem-tunel');
const WINDOWS = process.platform === 'win32';

const processos = [];
let encerrando = false;

function encerrar(codigo = 0) {
  if (encerrando) return;
  encerrando = true;
  for (const p of processos) {
    if (p.exitCode !== null || !p.pid) continue;
    // no Windows, /T derruba também os filhos (o painel, por exemplo)
    if (WINDOWS) spawnSync('taskkill', ['/T', '/F', '/PID', String(p.pid)], { stdio: 'ignore' });
    else p.kill();
  }
  process.exit(codigo);
}

function falhar(mensagem) {
  console.error('\nERRO: ' + mensagem);
  encerrar(1);
}

/** Linhas CHAVE=valor. Linha vazia ou com # é ignorada. */
function lerEnv(arquivo) {
  if (!existsSync(arquivo)) return {};
  const pares = readFileSync(arquivo, 'utf8')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(l))
    .filter((m) => m && m[2])
    .map((m) => [m[1], m[2].replace(/^(["'])(.*)\1$/, '$2')]);
  return Object.fromEntries(pares);
}

// O Vite escuta só em "localhost" (às vezes só no IPv6, ::1): testar uma porta genérica não basta.
const livreEm = (porta, host) =>
  new Promise((ok) => {
    const s = createServer()
      .once('error', (e) => ok(e.code === 'EADDRNOTAVAIL')) // sem IPv6 na máquina: conta como livre
      .once('listening', () => s.close(() => ok(true)));
    s.listen(porta, host);
  });
const portaLivre = async (porta) => (await livreEm(porta, '127.0.0.1')) && (await livreEm(porta, '::1'));

function subir(nome, comando, args, opcoes, aoLer) {
  const p = spawn(comando, args, { ...opcoes, stdio: ['pipe', 'pipe', 'pipe'] });
  processos.push(p);
  for (const saida of [p.stdout, p.stderr]) {
    saida.setEncoding('utf8');
    saida.on('data', (texto) => {
      if (aoLer) return aoLer(texto);
      for (const linha of texto.split(/\r?\n/)) if (linha.trim()) console.log(`[${nome}] ${linha}`);
    });
  }
  p.on('error', (e) => falhar(`não consegui iniciar ${nome}: ${e.message}`));
  p.on('exit', (codigo) => !encerrando && falhar(`${nome} parou (código ${codigo}).`));
  return p;
}

async function esperar(url, nome, segundos = 60) {
  for (let i = 0; i < segundos * 2; i++) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      /* ainda subindo */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  falhar(`${nome} não respondeu em ${segundos} s (${url}).`);
}

function acharCloudflared() {
  const fixos = ['C:\\Program Files (x86)\\cloudflared\\cloudflared.exe', 'C:\\Program Files\\cloudflared\\cloudflared.exe'];
  return fixos.find(existsSync) || 'cloudflared';
}

process.on('SIGINT', () => encerrar(0));
process.on('SIGTERM', () => encerrar(0));

const python = join(IA, '.venv', WINDOWS ? 'Scripts/python.exe' : 'bin/python');
const vite = join(APP, 'node_modules', 'vite', 'bin', 'vite.js');
if (!existsSync(python)) falhar('falta o ambiente da IA. Em ia/: python -m venv .venv e pip install -r requirements.txt');
if (!existsSync(vite)) falhar('falta instalar o app. Rode: npm install --prefix app/avisa-app');
for (const porta of [8000, 5173, 5180]) {
  if (!(await portaLivre(porta))) {
    falhar(
      `a porta ${porta} já está em uso, provavelmente por uma execução anterior que ficou aberta.\n` +
        'Feche a outra janela do comando ou, no PowerShell, rode:\n' +
        '  Get-NetTCPConnection -State Listen -LocalPort 8000,5173,5180 | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }'
    );
  }
}

const env = { ...process.env, ...lerEnv(join(IA, '.env')) };
env.AVISA_IA_MODELO ||= 'claude-sonnet-5-5';
// Sem chave própria, cria uma a cada execução: só quem tem o link consegue gastar os créditos.
env.AVISA_CHAVE_LANCAMENTO ||= randomBytes(9).toString('base64url');

console.log(`Modelo: ${env.AVISA_IA_MODELO}`);
console.log(`Planilha: ${env.AVISA_PLANILHA_URL && env.AVISA_PLANILHA_CHAVE ? 'ligada' : 'desligada (preencha ia/.env)'}`);

subir('ia', python, ['-m', 'uvicorn', 'avisa_ia.api:app', '--port', '8000'], { cwd: IA, env });
await esperar('http://127.0.0.1:8000/saude', 'A IA');

// o app não recebe as chaves da IA: só o que está no .env dele
subir('app', process.execPath, [vite, '--port', '5173', '--strictPort'], { cwd: APP, env: { ...process.env, AVISA_SEM_HMR: '1' } });
await esperar('http://localhost:5173/', 'O app');
await esperar('http://localhost:5173/painel/', 'O painel', 30);

const comChave = (base) => `${base}/?chave=${encodeURIComponent(env.AVISA_CHAVE_LANCAMENTO)}`;

if (SEM_TUNEL) {
  console.log(`\nPronto, só neste PC:\n\n  ${comChave('http://localhost:5173')}\n\nCtrl+C encerra tudo.`);
} else {
  console.log('Abrindo o túnel do Cloudflare...');
  let registro = '';
  let mostrado = false;
  subir('túnel', acharCloudflared(), ['tunnel', '--url', 'http://localhost:5173'], {}, (texto) => {
    if (mostrado) return;
    registro += texto;
    const achado = /https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/.exec(registro);
    if (!achado) return;
    mostrado = true;
    console.log(`\nPronto. Abra no celular (ou gere um QR code com este link):\n\n  ${comChave(achado[0])}\n`);
    console.log('O endereço vale enquanto esta janela estiver aberta. Ctrl+C encerra tudo.');
  });
  setTimeout(() => !mostrado && falhar('o túnel não devolveu um endereço em 60 s. Confira a internet.\n' + registro.slice(-1500)), 60000);
}
