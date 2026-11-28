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

export const IconCasa = (p) => (
  <I {...p}>
    <path d="M4 15L16 5l12 10M8 13v14h16V13" />
  </I>
);
export const IconPessoas = (p) => (
  <I {...p}>
    <circle cx="12" cy="10" r="5" />
    <path d="M3 27c0-12 18-12 18 0M21 6c6 0 6 9 0 9M24 19c4 1 5 4 5 8" />
  </I>
);
export const IconEstrela = (p) => (
  <I {...p}>
    <path d="M16 4l3.7 7.6 8.3 1.2-6 5.9 1.4 8.3-7.4-3.9L8.6 27 10 18.7l-6-5.9 8.3-1.2z" />
  </I>
);
export const IconGrafico = (p) => (
  <I {...p}>
    <path d="M5 4v23h23M11 21v-6M18 21V9M25 21v-9" />
  </I>
);
export const IconBusca = (p) => (
  <I {...p}>
    <circle cx="14" cy="14" r="8" />
    <path d="M20 20l7 7" />
  </I>
);
export const IconSeta = (p) => (
  <I {...p}>
    <path d="M12 7l9 9-9 9" />
  </I>
);
export const IconTelefone = (p) => (
  <I {...p}>
    <path d="M6 5h6l3 7-4 3c2 4 5 7 9 9l3-4 6 3v5c0 1-1 2-3 2C14 29 3 18 4 7c0-1 1-2 2-2z" />
  </I>
);
export const IconDocumento = (p) => (
  <I {...p}>
    <path d="M8 4h11l6 6v18H8zM19 4v6h6M12 17h9M12 22h9" />
  </I>
);

export const IconJornal = (p) => (
  <I {...p}>
    <path d="M5 6h18v20H7a2 2 0 0 1-2-2z" />
    <path d="M23 11h4v13a2 2 0 0 1-4 0" />
    <path d="M9 11h10M9 16h10M9 21h6" />
  </I>
);
export const IconSetaEsq = (p) => (
  <I {...p}>
    <path d="M20 7l-9 9 9 9" />
  </I>
);
export const IconIA = (p) => (
  <I {...p}>
    <path d="M16 4l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" />
  </I>
);
export const IconLocal = (p) => (
  <I {...p}>
    <path d="M16 29s9-9 9-16a9 9 0 0 0-18 0c0 7 9 16 9 16z" />
    <circle cx="16" cy="13" r="3" />
  </I>
);
export const IconAlerta = (p) => (
  <I {...p}>
    <path d="M16 5l12 22H4z" />
    <path d="M16 13v6M16 23v.5" />
  </I>
);

export const ICONES_CATEGORIA = {
  buraco: IconBuraco,
  descarte: IconLixo,
  esgoto: IconEsgoto,
  desmatamento: IconArvore,
};
