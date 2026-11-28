// Validações de formulário (conveniência de UX). O backend repete todas elas.
export const emailValido = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim());

export const REQUISITOS_SENHA = [
  { id: 'tam', texto: 'Pelo menos 8 caracteres', ok: (s) => s.length >= 8 },
  { id: 'letra', texto: 'Uma letra', ok: (s) => /[A-Za-zÀ-ÿ]/.test(s) },
  { id: 'num', texto: 'Um número', ok: (s) => /\d/.test(s) },
];
export const senhaValida = (s) => REQUISITOS_SENHA.every((r) => r.ok(s));
