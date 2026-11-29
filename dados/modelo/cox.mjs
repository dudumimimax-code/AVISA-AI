// Modelo de Cox (riscos proporcionais) estratificado, em JavaScript puro.
// Sem dependências: roda no Node (treino) e no navegador (aplicação no painel).
//
// Ideia em uma linha: cada caso tem um "risco de agravar" que é o risco base da sua
// categoria multiplicado por exp(β·x). O treino acha os β que melhor explicam
// QUEM agravou ANTES de quem, levando em conta os casos censurados
// (consertados antes de piorar ou ainda em observação).
//
// Caso: { t: dias até agravar ou até sair da observação, evento: 1 agravou | 0 censurado, x: [..], estrato }

/** Resolve A·v = b (Gauss com pivotamento parcial). A é pequena (poucas covariáveis). */
function resolver(A, b) {
  const n = b.length;
  const M = A.map((linha, i) => [...linha, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let i = c + 1; i < n; i++) if (Math.abs(M[i][c]) > Math.abs(M[p][c])) p = i;
    [M[c], M[p]] = [M[p], M[c]];
    if (Math.abs(M[c][c]) < 1e-12) throw new Error('Matriz singular no ajuste do Cox');
    for (let i = c + 1; i < n; i++) {
      const f = M[i][c] / M[c][c];
      for (let j = c; j <= n; j++) M[i][j] -= f * M[c][j];
    }
  }
  const v = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = M[i][n];
    for (let j = i + 1; j < n; j++) s -= M[i][j] * v[j];
    v[i] = s / M[i][i];
  }
  return v;
}

/** Inversa (para os erros-padrão dos β). */
function inverter(A) {
  const n = A.length;
  return A.map((_, i) => resolver(A, A.map((__, k) => (k === i ? 1 : 0)))).map((_, i, cols) => cols.map((col) => col[i]));
}

const porEstrato = (casos) => {
  const grupos = new Map();
  for (const c of casos) {
    if (!grupos.has(c.estrato)) grupos.set(c.estrato, []);
    grupos.get(c.estrato).push(c);
  }
  // Do maior tempo para o menor: o conjunto de risco cresce enquanto descemos.
  for (const g of grupos.values()) g.sort((a, b) => b.t - a.t);
  return grupos;
};

/** Log-verossimilhança parcial (empates de Breslow), gradiente e hessiana. */
function verossimilhanca(grupos, beta) {
  const p = beta.length;
  let ll = 0;
  const grad = new Array(p).fill(0);
  const hess = Array.from({ length: p }, () => new Array(p).fill(0));
  for (const g of grupos.values()) {
    let s0 = 0;
    const s1 = new Array(p).fill(0);
    const s2 = Array.from({ length: p }, () => new Array(p).fill(0));
    let i = 0;
    while (i < g.length) {
      // Junta todos os casos com o mesmo tempo antes de contar os eventos (Breslow).
      let j = i;
      while (j < g.length && g[j].t === g[i].t) {
        const { x } = g[j];
        const w = Math.exp(x.reduce((s, v, k) => s + v * beta[k], 0));
        s0 += w;
        for (let a = 0; a < p; a++) {
          s1[a] += w * x[a];
          for (let b = 0; b < p; b++) s2[a][b] += w * x[a] * x[b];
        }
        j++;
      }
      for (let k = i; k < j; k++) {
        if (!g[k].evento) continue;
        const { x } = g[k];
        ll += x.reduce((s, v, a) => s + v * beta[a], 0) - Math.log(s0);
        for (let a = 0; a < p; a++) {
          grad[a] += x[a] - s1[a] / s0;
          for (let b = 0; b < p; b++) hess[a][b] -= s2[a][b] / s0 - (s1[a] * s1[b]) / (s0 * s0);
        }
      }
      i = j;
    }
  }
  return { ll, grad, hess };
}

/**
 * Ajusta o Cox por Newton-Raphson.
 * Devolve β, erros-padrão, log-verossimilhança e o risco base acumulado H0(t) por estrato,
 * amostrado na grade `grade` (dias).
 */
export function ajustarCox(casos, { grade, maxIter = 50, tolerancia = 1e-9 } = {}) {
  const p = casos[0].x.length;
  const grupos = porEstrato(casos);
  let beta = new Array(p).fill(0);
  let atual = verossimilhanca(grupos, beta);
  let iteracoes = 0;
  for (; iteracoes < maxIter; iteracoes++) {
    const passo = resolver(atual.hess.map((l) => l.map((v) => -v)), atual.grad);
    let fator = 1;
    let novo;
    let tentativa;
    // Meio passo enquanto a verossimilhança piorar (deixa o Newton estável).
    do {
      novo = beta.map((b, k) => b + fator * passo[k]);
      tentativa = verossimilhanca(grupos, novo);
      fator /= 2;
    } while (tentativa.ll < atual.ll - 1e-12 && fator > 1e-6);
    const mudou = Math.max(...novo.map((b, k) => Math.abs(b - beta[k])));
    beta = novo;
    atual = tentativa;
    if (mudou < tolerancia) break;
  }
  const covariancia = inverter(atual.hess.map((l) => l.map((v) => -v)));
  return {
    beta,
    erroPadrao: covariancia.map((l, k) => Math.sqrt(Math.max(0, l[k]))),
    ll: atual.ll,
    iteracoes,
    h0: grade ? riscoBase(grupos, beta, grade) : null,
  };
}

/** Risco base acumulado de Breslow por estrato: H0(t) = Σ eventos até t / Σ exp(β·x) no conjunto de risco. */
export function riscoBase(gruposOuCasos, beta, grade) {
  const grupos = gruposOuCasos instanceof Map ? gruposOuCasos : porEstrato(gruposOuCasos);
  const saida = {};
  for (const [estrato, g] of grupos) {
    // g está do maior tempo para o menor; percorremos acumulando o conjunto de risco.
    const saltos = []; // [tempo, incremento]
    let s0 = 0;
    let i = 0;
    while (i < g.length) {
      let j = i;
      let eventos = 0;
      while (j < g.length && g[j].t === g[i].t) {
        s0 += Math.exp(g[j].x.reduce((s, v, k) => s + v * beta[k], 0));
        eventos += g[j].evento;
        j++;
      }
      if (eventos) saltos.push([g[i].t, eventos / s0]);
      i = j;
    }
    saltos.reverse();
    let acumulado = 0;
    let k = 0;
    saida[estrato] = grade.map((t) => {
      while (k < saltos.length && saltos[k][0] <= t) acumulado += saltos[k++][1];
      return acumulado;
    });
  }
  return saida;
}

/** H0 em qualquer dia, interpolando na grade (fica constante depois do fim). */
export function h0Em(curva, grade, dia) {
  if (dia <= grade[0]) return curva[0];
  for (let i = 1; i < grade.length; i++) {
    if (dia <= grade[i]) {
      const f = (dia - grade[i - 1]) / (grade[i] - grade[i - 1]);
      return curva[i - 1] + f * (curva[i] - curva[i - 1]);
    }
  }
  return curva.at(-1);
}

/**
 * Chance de agravar nos próximos `horizonte` dias, sabendo que o caso já está há `idade` dias sem agravar:
 * F = 1 − S(idade + h) / S(idade), com S(t) = exp(−H0(t)·exp(β·x)).
 */
export function chanceAgravar({ curva, grade, beta, x, idade = 0, horizonte }) {
  const efeito = Math.exp(x.reduce((s, v, k) => s + v * beta[k], 0));
  const dH = h0Em(curva, grade, idade + horizonte) - h0Em(curva, grade, idade);
  return 1 - Math.exp(-dH * efeito);
}

/**
 * Índice C de Harrell: entre pares comparáveis, quantas vezes quem agravou antes tinha risco previsto maior.
 * 0,5 = sorteio; 1 = ordenação perfeita.
 */
export function indiceC(casos, risco) {
  let concordantes = 0;
  let comparaveis = 0;
  for (let i = 0; i < casos.length; i++) {
    if (!casos[i].evento) continue;
    for (let j = 0; j < casos.length; j++) {
      if (casos[j].t <= casos[i].t) continue;
      comparaveis++;
      if (risco[i] > risco[j]) concordantes++;
      else if (risco[i] === risco[j]) concordantes += 0.5;
    }
  }
  return comparaveis ? concordantes / comparaveis : null;
}
