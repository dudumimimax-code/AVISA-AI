const base = {
  width: 28,
  height: 28,
  viewBox: '0 0 32 32',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
};
const I = (p) => <svg {...base} {...p} />;

export const IconCamera = (p) => (
  <I {...p}>
    <path d="M4 10h5l2-3h10l2 3h5v15H4z" />
    <circle cx="16" cy="17" r="5" />
  </I>
);
export const IconBuraco = (p) => (
  <I {...p}>
    <path d="M2 12h28M2 26h28" />
    <ellipse cx="16" cy="19" rx="8" ry="3.5" />
  </I>
);
export const IconLixo = (p) => (
  <I {...p}>
    <path d="M7 9h18M13 9V6h6v3M9 9l1.5 17h11L23 9" />
    <path d="M14 14v8M18 14v8" />
  </I>
);
export const IconEsgoto = (p) => (
  <I {...p}>
    <path d="M3 10c3-3 5 3 8 0s5 3 8 0 5 3 8 0" />
    <path d="M3 18c3-3 5 3 8 0s5 3 8 0 5 3 8 0" />
    <path d="M16 23v5" />
  </I>
);
export const IconArvore = (p) => (
  <I {...p}>
    <path d="M16 4l8 11h-5l6 9H7l6-9H8z" />
    <path d="M16 24v5" />
  </I>
);
export const IconLista = (p) => (
  <I {...p}>
    <path d="M11 8h16M11 16h16M11 24h16" />
    <path d="M4 8h2M4 16h2M4 24h2" />
  </I>
);
export const IconCesta = (p) => (
  <I {...p}>
    <path d="M5 13h22l-2.5 14h-17z" />
    <path d="M10 13l5-8M22 13l-5-8" />
  </I>
);
export const IconCheck = (p) => (
  <I {...p}>
    <path d="M6 17l7 7L26 9" />
  </I>
);
export const IconPlus = (p) => (
  <I {...p}>
    <path d="M16 6v20M6 16h20" />
  </I>
);

export const ICONES_CATEGORIA = {
  buraco: IconBuraco,
  descarte: IconLixo,
  esgoto: IconEsgoto,
  desmatamento: IconArvore,
};
