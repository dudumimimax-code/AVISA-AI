import { NIVEIS } from '../config';

// Não depende só de cor: o texto e o número de barras também indicam a gravidade.
export default function LevelBadge({ nivel }) {
  if (!nivel) return null;
  const n = NIVEIS[nivel];
  return (
    <span className={`level level--${nivel}`}>
      <span className="level__bars" aria-hidden="true">
        {[1, 2, 3].map((i) => (
          <i key={i} className={i <= nivel ? 'on' : ''} />
        ))}
      </span>
      {n.rotulo} · {n.descricao}
    </span>
  );
}
