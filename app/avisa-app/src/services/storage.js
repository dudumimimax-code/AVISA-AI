const P = 'avisa.';
export const load = (k, fallback) => {
  try {
    const v = localStorage.getItem(P + k);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
};
export const save = (k, v) => {
  try {
    localStorage.setItem(P + k, JSON.stringify(v));
  } catch {}
};
export const remove = (k) => {
  try {
    localStorage.removeItem(P + k);
  } catch {}
};
