// Regras da aba Blog que não dependem da tela.
import { CONFIG } from '../config';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

// "2026-11-27" -> "27 nov 2026". Com omitirAnoAtual: "27 nov" para datas deste ano.
export function formatarData(iso, { omitirAnoAtual = false } = {}) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  if (!m) return '';
  const [, ano, mes, dia] = m;
  const mostrarAno = !omitirAnoAtual || Number(ano) !== new Date().getFullYear();
  return `${Number(dia)} ${MESES[Number(mes) - 1]}${mostrarAno ? ' ' + ano : ''}`;
}

// O carrossel dá a volta: depois do último card vem o primeiro. Confere todas as janelas de `janela` cards seguidos.
function violaJanela(lista, janela) {
  const n = lista.length;
  if (n < 2) return false;
  const tam = Math.min(janela, n);
  for (let ini = 0; ini < n; ini++) {
    let patrocinados = 0;
    for (let k = 0; k < tam; k++) if (lista[(ini + k) % n].tipo === 'patrocinador') patrocinados++;
    if (patrocinados > 1) return true;
  }
  return false;
}

// Separa o que vai no carrossel do que vai em "Mais notícias".
// Regra: no máximo 1 patrocinador a cada `janela` cards (padrão 3). Patrocinador que não cabe
// no carrossel não é perdido: desce para "Mais notícias", onde também aparece com o selo Patrocinado.
export function dividirBlog(itens, janela = CONFIG.BLOG_JANELA_PATROCINIO) {
  const carrossel = [];
  const excedentes = [];
  const resto = [];
  for (const item of itens) {
    if (!item.destaque) {
      resto.push(item);
      continue;
    }
    const recentes = carrossel.slice(-(janela - 1));
    if (item.tipo === 'patrocinador' && recentes.some((i) => i.tipo === 'patrocinador')) excedentes.push(item);
    else carrossel.push(item);
  }
  while (violaJanela(carrossel, janela)) {
    let ultimo = carrossel.length - 1;
    while (carrossel[ultimo].tipo !== 'patrocinador') ultimo--;
    excedentes.push(...carrossel.splice(ultimo, 1));
  }
  return { carrossel, mais: [...resto, ...excedentes] };
}
