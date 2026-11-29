// Gráficos da Visão geral com Chart.js (react-chartjs-2). Cores das categorias as mesmas do mapa.
import {
  BarController, BarElement, CategoryScale, Chart as ChartJS, Legend, LineController, LineElement,
  LinearScale, PointElement, ScatterController, Tooltip,
} from 'chart.js';
import { Bar, Scatter } from 'react-chartjs-2';
import { CATEGORIAS, NIVEIS } from './analise.js';
import { nomeMes } from './Graficos.jsx';
import { MATRIZ } from './preditivo.js';

// Chart.js é modular: só registramos o que os gráficos usam.
ChartJS.register(
  BarController, BarElement, CategoryScale, LinearScale, LineController, LineElement, PointElement,
  ScatterController, Tooltip, Legend,
);
ChartJS.defaults.font.family = "system-ui, -apple-system, 'Segoe UI', sans-serif";
ChartJS.defaults.font.size = 12;
ChartJS.defaults.color = '#52514e';

const GRADE = '#e1e0d9';
const ASFALTO = '#22282e';
const COR_NIVEL = { 1: '#c3c2b7', 2: '#ffc20e', 3: '#d03b3b' };
const legenda = { position: 'bottom', labels: { boxWidth: 12, boxHeight: 12, usePointStyle: false, padding: 14 } };

/** Relatos por mês (barras empilhadas por categoria) e chuva do mês (linha, eixo da direita). */
export function EvolucaoMensal({ serie }) {
  const rotulos = serie.map((m) => `${nomeMes(m.mes)}${m.parcial ? '*' : ''}`);
  const data = {
    labels: rotulos,
    datasets: [
      {
        type: 'line',
        label: 'Chuva (mm)',
        data: serie.map((m) => m.chuva),
        yAxisID: 'chuva',
        borderColor: ASFALTO,
        backgroundColor: ASFALTO,
        borderDash: [5, 4],
        borderWidth: 2,
        pointRadius: 3,
        tension: 0.3,
        order: 0,
      },
      ...CATEGORIAS.map((c) => ({
        type: 'bar',
        label: c.rotulo,
        data: serie.map((m) => m.porCategoria[c.id]),
        backgroundColor: c.cor,
        stack: 'relatos',
        yAxisID: 'relatos',
        borderRadius: 2,
        order: 1,
      })),
    ],
  };
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: legenda,
      tooltip: {
        callbacks: {
          footer: (itens) => {
            const i = itens[0]?.dataIndex;
            return i == null ? '' : `Total: ${serie[i].total} relatos${serie[i].parcial ? ' (mês em andamento)' : ''}`;
          },
        },
      },
    },
    scales: {
      x: { stacked: true, grid: { display: false } },
      relatos: { type: 'linear', position: 'left', stacked: true, beginAtZero: true, title: { display: true, text: 'Relatos' }, grid: { color: GRADE }, ticks: { precision: 0 } },
      chuva: { type: 'linear', position: 'right', beginAtZero: true, title: { display: true, text: 'Chuva (mm)' }, grid: { display: false } },
    },
  };
  return (
    <div className="grafico grafico--alto">
      <Bar data={data} options={options} aria-label="Relatos por mês, por categoria, com a chuva do mês" role="img" />
    </div>
  );
}

/** Entradas (validados que chegaram) × saídas (resolvidos) por mês, com o estoque em aberto no fim do mês. */
export function FluxoMensal({ fluxo }) {
  const data = {
    labels: fluxo.map((m) => `${nomeMes(m.mes)}${m.parcial ? '*' : ''}`),
    datasets: [
      {
        type: 'line',
        label: 'Em aberto no fim do mês',
        data: fluxo.map((m) => m.estoque),
        borderColor: '#d03b3b',
        backgroundColor: '#d03b3b',
        borderWidth: 2.5,
        pointRadius: 3,
        tension: 0.25,
        order: 0,
      },
      { type: 'bar', label: 'Entradas (validados)', data: fluxo.map((m) => m.entradas), backgroundColor: '#52606d', borderRadius: 2, order: 1 },
      { type: 'bar', label: 'Saídas (resolvidos)', data: fluxo.map((m) => m.saidas), backgroundColor: '#0ca30c', borderRadius: 2, order: 1 },
    ],
  };
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: legenda,
      tooltip: {
        callbacks: {
          footer: (itens) => {
            const m = fluxo[itens[0]?.dataIndex];
            if (!m) return '';
            const saldo = m.entradas - m.saidas;
            return `Saldo do mês: ${saldo > 0 ? `+${saldo} (a fila cresceu)` : saldo < 0 ? `${saldo} (a fila diminuiu)` : '0'}`;
          },
        },
      },
    },
    scales: {
      x: { grid: { display: false } },
      y: { beginAtZero: true, grid: { color: GRADE }, ticks: { precision: 0 }, title: { display: true, text: 'Relatos' } },
    },
  };
  return (
    <div className="grafico">
      <Bar data={data} options={options} aria-label="Entradas e saídas de relatos por mês, com o estoque em aberto" role="img" />
    </div>
  );
}

// Matriz de prioridade: limites dos quadrantes (definidos em preditivo.js, usados também no Resumo do dia).
export { MATRIZ };
const QUADRANTES = [
  { texto: 'AGIR JÁ', x: 'direita', y: 'cima', cor: '#d03b3b' },
  { texto: 'ANTECIPAR', x: 'direita', y: 'baixo', cor: '#b87700' },
  { texto: 'RESOLVER ATRASO', x: 'esquerda', y: 'cima', cor: '#52606d' },
  { texto: 'MONITORAR', x: 'esquerda', y: 'baixo', cor: '#8f8d86' },
];

// Desenha as linhas dos quadrantes e os nomes nos cantos (plugin local, só deste gráfico).
const quadrantes = {
  id: 'quadrantes',
  beforeDatasetsDraw(chart) {
    const { ctx, chartArea: a, scales: { x, y } } = chart;
    const px = x.getPixelForValue(MATRIZ.risco * 100);
    const py = y.getPixelForValue(MATRIZ.dias);
    ctx.save();
    ctx.fillStyle = 'rgba(208, 59, 59, 0.06)';
    ctx.fillRect(px, a.top, a.right - px, py - a.top);
    ctx.strokeStyle = '#8f8d86';
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(px, a.top); ctx.lineTo(px, a.bottom);
    ctx.moveTo(a.left, py); ctx.lineTo(a.right, py);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = "700 11px system-ui, -apple-system, 'Segoe UI', sans-serif";
    for (const q of QUADRANTES) {
      ctx.fillStyle = q.cor;
      ctx.textAlign = q.x === 'direita' ? 'right' : 'left';
      ctx.textBaseline = q.y === 'cima' ? 'top' : 'bottom';
      ctx.fillText(q.texto, q.x === 'direita' ? a.right - 6 : a.left + 6, q.y === 'cima' ? a.top + 6 : a.bottom - 6);
    }
    ctx.restore();
  },
};

/**
 * Matriz de prioridade: cada relato em aberto é um ponto.
 * x = chance de agravar em 6 meses; y = dias em aberto; cor = categoria; tamanho = gravidade.
 * Clicar num ponto abre a ficha.
 */
export function MatrizPrioridade({ pontos, aoEscolher }) {
  const data = {
    datasets: CATEGORIAS.map((c) => {
      const dela = pontos.filter((p) => p.r.categoria === c.id);
      return {
        label: c.rotulo,
        data: dela.map((p) => ({ x: Math.round(p.a.f180 * 1000) / 10, y: p.r.dias, r: p.r })),
        backgroundColor: `${c.cor}cc`,
        borderColor: '#fff',
        borderWidth: 1.5,
        pointRadius: dela.map((p) => 3 + p.r.nivel * 2.5),
        pointHoverRadius: dela.map((p) => 5 + p.r.nivel * 2.5),
      };
    }),
  };
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    onClick: (_evento, elementos, chart) => {
      const el = elementos[0];
      if (el) aoEscolher(chart.data.datasets[el.datasetIndex].data[el.index].r);
    },
    onHover: (evento, elementos) => { evento.native.target.style.cursor = elementos.length ? 'pointer' : 'default'; },
    plugins: {
      legend: legenda,
      tooltip: {
        callbacks: {
          label: (item) => {
            const { r } = item.raw;
            return `${r.protocolo} · ${r.bairro}: ${item.raw.x.toLocaleString('pt-BR')}% de agravar, ${r.dias} dias em aberto (${NIVEIS[r.nivel]})`;
          },
        },
      },
    },
    scales: {
      x: {
        min: 0,
        max: 100,
        title: { display: true, text: 'Chance de agravar em 6 meses (%)' },
        grid: { color: GRADE },
        ticks: { callback: (v) => `${v}%` },
      },
      y: { beginAtZero: true, title: { display: true, text: 'Dias em aberto' }, grid: { color: GRADE } },
    },
  };
  return (
    <div className="grafico grafico--alto">
      <Scatter data={data} options={options} plugins={[quadrantes]} aria-label="Matriz de prioridade: chance de agravar por dias em aberto" role="img" />
    </div>
  );
}

/** Relatos por categoria, empilhados por gravidade (barras horizontais). */
export function CategoriaGravidade({ grupos }) {
  const data = {
    labels: grupos.map((g) => g.rotulo),
    datasets: [1, 2, 3].map((n) => ({
      label: NIVEIS[n],
      data: grupos.map((g) => g.niveis[n - 1]),
      backgroundColor: COR_NIVEL[n],
      borderColor: n === 1 ? '#8f8d86' : COR_NIVEL[n],
      borderWidth: n === 1 ? 1 : 0,
      stack: 'nivel',
      borderRadius: 2,
    })),
  };
  const options = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: { legend: legenda },
    scales: {
      x: { stacked: true, beginAtZero: true, grid: { color: GRADE }, ticks: { precision: 0 } },
      y: { stacked: true, grid: { display: false } },
    },
  };
  return (
    <div className="grafico">
      <Bar data={data} options={options} aria-label="Relatos por categoria e gravidade" role="img" />
    </div>
  );
}
