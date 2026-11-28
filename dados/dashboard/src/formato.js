// Formatação de textos usada em várias partes do painel.
export const dataBR = (d) => d.split('-').reverse().join('/');
export const pct = (parte, todo) => (todo ? `${Math.round((parte / todo) * 100)}%` : '–');
