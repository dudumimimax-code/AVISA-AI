// Gráficos da Visão geral com Chart.js (react-chartjs-2). Cores das categorias as mesmas do mapa.
import {
  BarController, BarElement, CategoryScale, Chart as ChartJS, Legend, LineController, LineElement,
  LinearScale, PointElement, Tooltip,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { CATEGORIAS, NIVEIS } from './analise.js';
import { nomeMes } from './Graficos.jsx';

// Chart.js é modular: só registramos o que os gráficos usam.
ChartJS.register(BarController, BarElement, CategoryScale, LinearScale, LineController, LineElement, PointElement, Tooltip, Legend);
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
