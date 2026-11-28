import { IconCheck } from './Icons';

// Cartela de carimbos: cada ponto é um carimbo. Completou, ganhou a cesta.
export default function StampCard({ total, meta }) {
  const feitos = Math.min(total, meta);
  return (
    <div className="stamps" role="img" aria-label={`${feitos} de ${meta} pontos para a cesta básica`}>
      {Array.from({ length: meta }, (_, i) => (
        <div key={i} className={'stamp' + (i < feitos ? ' is-done' : '')}>
          {i < feitos ? <IconCheck width={30} height={30} /> : <span>{i + 1}</span>}
        </div>
      ))}
    </div>
  );
}
