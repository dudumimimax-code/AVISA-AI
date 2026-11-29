// Gera os efeitos sonoros do vídeo em public/sons/*.wav (síntese em código: originais, sem licença de terceiros).
// Uso: node gerar-sons.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 44100;
const SAIDA = join(dirname(fileURLToPath(import.meta.url)), 'public', 'sons');
mkdirSync(SAIDA, { recursive: true });

// ---------- utilidades ----------
let semente = 12345;
const ruido = () => {
  semente = (semente * 1664525 + 1013904223) >>> 0;
  return (semente / 4294967296) * 2 - 1;
};
const canal = (seg) => new Float32Array(Math.ceil(seg * SR));
const env = (t, ataque, queda) => (t < 0 ? 0 : t < ataque ? t / ataque : Math.exp(-(t - ataque) / queda));
const sino = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin((Math.PI * (t - a)) / (b - a)));

function passaBaixa(x, corte) {
  const y = new Float32Array(x.length);
  let v = 0;
  for (let i = 0; i < x.length; i++) {
    const fc = typeof corte === 'function' ? corte(i / SR) : corte;
    const a = 1 - Math.exp((-2 * Math.PI * fc) / SR);
    v += a * (x[i] - v);
    y[i] = v;
  }
  return y;
}
function passaAlta(x, corte) {
  const b = passaBaixa(x, corte);
  return x.map((v, i) => v - b[i]);
}
// passa-banda (biquad) com frequência que pode variar no tempo
function passaBanda(x, freq, q = 2) {
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const f = typeof freq === 'function' ? freq(i / SR) : freq;
    const w = (2 * Math.PI * f) / SR, al = Math.sin(w) / (2 * q), c = Math.cos(w);
    const b0 = al, b2 = -al, a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
    const v = (b0 * x[i] + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}
function normalizar(x, pico = 0.9) {
  let m = 0;
  for (const v of x) m = Math.max(m, Math.abs(v));
  return m ? x.map((v) => (v / m) * pico) : x;
}
// tom com parciais e queda exponencial (sininho, "plim")
function tom(seg, f, { inicio = 0, queda = 0.35, parciais = [1, 0.5, 0.25], razoes = [1, 2, 3], ataque = 0.004, vol = 1 } = {}) {
  const x = canal(seg);
  for (let i = 0; i < x.length; i++) {
    const t = i / SR - inicio;
    if (t < 0) continue;
    let v = 0;
    parciais.forEach((a, k) => (v += a * Math.sin(2 * Math.PI * f * razoes[k] * t) * Math.exp((-t * (k + 1)) / (queda * 1.3))));
    x[i] = v * env(t, ataque, queda) * vol;
  }
  return x;
}
const somar = (...xs) => {
  const n = Math.max(...xs.map((x) => x.length));
  const y = new Float32Array(n);
  xs.forEach((x) => x.forEach((v, i) => (y[i] += v)));
  return y;
};

function salvar(nome, esq, dir = esq) {
  const n = Math.max(esq.length, dir.length);
  const buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  const fade = Math.min(256, n);
  for (let i = 0; i < n; i++) {
    const g = i > n - fade ? (n - i) / fade : 1; // sem estalo no fim
    const l = Math.max(-1, Math.min(1, (esq[i] || 0) * g));
    const r = Math.max(-1, Math.min(1, (dir[i] || 0) * g));
    buf.writeInt16LE(Math.round(l * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(r * 32767), 46 + i * 4);
  }
  writeFileSync(join(SAIDA, nome + '.wav'), buf);
  console.log('ok', nome);
}
const panear = (x, pan) => {
  // pan: função do tempo, -1 (esquerda) a 1 (direita)
  const e = new Float32Array(x.length), d = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const p = typeof pan === 'function' ? pan(i / SR) : pan;
    const a = ((p + 1) * Math.PI) / 4;
    e[i] = x[i] * Math.cos(a); d[i] = x[i] * Math.sin(a);
  }
  return [e, d];
};

// ---------- sons ----------

// Carro passando (motor + pneu), da esquerda para a direita, com efeito Doppler
{
  const seg = 2.8, x = canal(seg), meio = 1.25;
  let fase = 0;
  const pneu = passaBaixa(canal(seg).map(() => ruido()), 900);
  for (let i = 0; i < x.length; i++) {
    const t = i / SR;
    const f = 62 * (1 + 0.1 * Math.tanh((meio - t) * 3));
    fase += (2 * Math.PI * f) / SR;
    const motor = Math.sin(fase) + 0.5 * Math.sin(2 * fase + 0.3) + 0.3 * Math.sin(3 * fase) + 0.15 * Math.sin(5 * fase);
    const perto = 1 / (1 + ((t - meio) * 2.2) ** 2);
    x[i] = (motor * 0.35 + pneu[i] * 2.2) * perto;
  }
  salvar('carro-passando', ...panear(normalizar(passaBaixa(x, 2500), 0.85), (t) => Math.tanh((t - meio) * 2)));
}

// "Tu-tum" do pneu caindo no buraco: duas pancadas graves + chacoalhar da suspensão e da lataria
{
  const seg = 0.9, x = canal(seg);
  const pancada = (ini, vol) => {
    let fase = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / SR - ini;
      if (t < 0) continue;
      const f = 48 + 70 * Math.exp(-t / 0.03);
      fase += (2 * Math.PI * f) / SR;
      x[i] += vol * Math.sin(fase) * env(t, 0.002, 0.12);
    }
    const r = passaBaixa(canal(seg).map(() => ruido()), 400);
    for (let i = 0; i < x.length; i++) {
      const t = i / SR - ini;
      if (t >= 0) x[i] += vol * 1.6 * r[i] * env(t, 0.001, 0.05);
    }
  };
  pancada(0.02, 1);
  pancada(0.19, 0.8);
  const lata = somar(...[310, 470, 655, 890].map((f, k) => tom(seg, f, { inicio: 0.03 + k * 0.004, queda: 0.12, parciais: [1], razoes: [1], vol: 0.06 })));
  salvar('buraco', normalizar(somar(x, lata), 0.95));
}

// Obturador de câmera com flash ("tchk-tchk" + chiado curto)
{
  const seg = 0.35, x = canal(seg);
  const clique = (ini, vol) => {
    for (let i = 0; i < x.length; i++) {
      const t = i / SR - ini;
      if (t >= 0) x[i] += vol * ruido() * env(t, 0.0005, 0.006);
    }
  };
  clique(0.0, 1);
  clique(0.075, 0.8);
  const chiado = passaAlta(canal(seg).map(() => ruido()), 3500).map((v, i) => v * 0.25 * sino(i / SR, 0.0, 0.12));
  const brilho = tom(seg, 2800, { queda: 0.08, parciais: [1], razoes: [1], vol: 0.12 });
  salvar('flash', normalizar(somar(passaAlta(x, 1200), chiado, brilho), 0.85));
}

// Toque leve (dedo na tela)
salvar('tap', normalizar(somar(tom(0.12, 1800, { queda: 0.025, parciais: [1, 0.3], razoes: [1, 2.7] })), 0.6));

// "Pop" (etiqueta aparecendo)
{
  const seg = 0.18, x = canal(seg);
  let fase = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / SR;
    const f = 380 + 900 * Math.exp(-t / 0.025);
    fase += (2 * Math.PI * f) / SR;
    x[i] = Math.sin(fase) * env(t, 0.002, 0.045);
  }
  salvar('pop', normalizar(x, 0.7));
}

// "Plim" de confirmação, um para cada item (sobe de tom: dó, mi, sol, dó)
[1046.5, 1318.5, 1568, 2093].forEach((f, k) =>
  salvar(`plim-${k + 1}`, normalizar(somar(tom(0.7, f, { queda: 0.28, parciais: [1, 0.35, 0.12], razoes: [1, 2.01, 3.98] }), tom(0.7, f * 1.5, { inicio: 0.05, queda: 0.22, parciais: [0.35], razoes: [1] })), 0.75))
);

// Aviso de "ficou em dúvida": duas notas suaves
salvar('aviso', normalizar(somar(tom(1.1, 784, { queda: 0.32, parciais: [1, 0.3], razoes: [1, 2] }), tom(1.1, 1046.5, { inicio: 0.16, queda: 0.4, parciais: [1, 0.3], razoes: [1, 2] })), 0.75));

// Swoosh (envio, cartões entrando) e swoosh para cima (celular subindo)
function swoosh(seg, f0, f1, nome, pan = 0) {
  const x = canal(seg).map(() => ruido());
  const y = passaBanda(x, (t) => f0 * Math.pow(f1 / f0, t / seg), 1.4).map((v, i) => v * sino(i / SR, 0, seg) ** 1.5);
  salvar(nome, ...panear(normalizar(y, 0.8), pan));
}
swoosh(0.45, 500, 3200, 'swoosh-sobe');
swoosh(0.4, 2600, 700, 'swoosh');
swoosh(0.55, 400, 4200, 'envio', (t) => -0.3 + t * 1.4);

// Análise da IA: bipes eletrônicos baixinhos
{
  const seg = 1.9, partes = [];
  for (let k = 0; k < 12; k++) partes.push(tom(seg, [1320, 1760, 1480, 1980][k % 4], { inicio: k * 0.15, queda: 0.03, parciais: [1], razoes: [1], vol: 0.5 }));
  salvar('analisando', normalizar(somar(...partes), 0.5));
}

// Sonar do radar de 200 m: "ping" com eco
{
  const seg = 2.2;
  const ping = (ini, vol) => tom(seg, 1180, { inicio: ini, queda: 0.45, parciais: [1, 0.2], razoes: [1, 2.02], ataque: 0.01, vol });
  salvar('sonar', normalizar(passaBaixa(somar(ping(0, 1), ping(0.42, 0.35), ping(0.84, 0.12)), 5000), 0.8));
}

// Celular vibrando (três pulsos)
{
  const seg = 1.4, x = canal(seg);
  for (let i = 0; i < x.length; i++) {
    const t = i / SR;
    const ligado = [0, 0.42, 0.84].some((a) => t >= a && t < a + 0.3);
    x[i] = ligado ? (Math.sign(Math.sin(2 * Math.PI * 165 * t)) * 0.6 + Math.sin(2 * Math.PI * 330 * t) * 0.3) * (0.7 + 0.3 * Math.sin(2 * Math.PI * 23 * t)) : 0;
  }
  salvar('vibra', normalizar(passaBaixa(x, 1400), 0.6));
}

// Progresso 1 → 10: nove bipes subindo de tom e de volume, a cada 0,227 s, e um acorde de sucesso no 10
{
  const passo = 6.8 / 30, seg = 9 * passo + 1.4, partes = [];
  for (let k = 0; k < 9; k++) {
    const f = 620 * Math.pow(2, k / 7);
    partes.push(tom(seg, f, { inicio: k * passo, queda: 0.07, parciais: [1, 0.25], razoes: [1, 2], vol: 0.35 + k * 0.07 }));
  }
  const fim = 9 * passo;
  [1046.5, 1318.5, 1568, 2093].forEach((f, k) => partes.push(tom(seg, f, { inicio: fim + k * 0.035, queda: 0.5, parciais: [1, 0.3], razoes: [1, 2], vol: 0.55 })));
  salvar('progresso', normalizar(somar(...partes), 0.85));
}

// Zoom no painel: subida de tom com ar
{
  const seg = 2.7, x = canal(seg);
  let fase = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / SR;
    const f = 180 * Math.pow(5, t / seg);
    fase += (2 * Math.PI * f) / SR;
    x[i] = Math.sin(fase) * 0.4 * (t / seg) ** 1.5;
  }
  const ar = passaBanda(canal(seg).map(() => ruido()), (t) => 500 * Math.pow(8, t / seg), 1.2).map((v, i) => v * ((i / SR) / seg) ** 2 * 1.6);
  const corte = canal(seg).map((_, i) => (i / SR > seg - 0.08 ? 0 : 1));
  salvar('zoom', normalizar(somar(x, ar).map((v, i) => v * corte[i]), 0.75));
}

// Alfinete caindo no mapa: blip de radar
{
  const seg = 0.6;
  salvar('pino', normalizar(somar(tom(seg, 880, { queda: 0.12, parciais: [1, 0.4], razoes: [1, 1.5] }), tom(seg, 1760, { inicio: 0.06, queda: 0.18, parciais: [0.5], razoes: [1] })), 0.75));
}

// Logo: grave cheio + brilho de acorde
{
  const seg = 2.8, x = canal(seg);
  let fase = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / SR;
    fase += (2 * Math.PI * (55 + 25 * Math.exp(-t / 0.08))) / SR;
    x[i] = Math.sin(fase) * env(t, 0.005, 0.7);
  }
  const brilho = somar(...[523.25, 659.25, 783.99, 1046.5].map((f, k) => tom(seg, f, { inicio: 0.02 + k * 0.02, queda: 1.1, parciais: [1, 0.2], razoes: [1, 2], ataque: 0.02, vol: 0.28 })));
  salvar('logo', normalizar(somar(x, brilho), 0.85));
}
