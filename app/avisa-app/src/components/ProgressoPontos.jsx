import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { IconEstrela, IconSeta } from './Icons';

// Cartão de progresso do Início: anel que enche até a cesta básica, uma casinha por ponto e quanto falta.
// Os números são os mesmos da aba Pontos (AppContext.pontos). Tocar leva para lá.
const R = 40;
const VOLTA = 2 * Math.PI * R;

export default function ProgressoPontos({ pontos }) {
  const meta = pontos.meta || 5;
  const feitos = Math.min(pontos.total || 0, meta);
  const faltam = meta - feitos;
  const liberada = pontos.cestaLiberada || faltam === 0;
  const [cheio, setCheio] = useState(false); // o anel enche ao aparecer
  useEffect(() => {
    const t = requestAnimationFrame(() => setCheio(true));
    return () => cancelAnimationFrame(t);
  }, []);

  const frase = liberada
    ? 'Sua cesta básica está liberada!'
    : feitos === 0
      ? 'Seu primeiro ponto está a um relato de distância.'
      : `Faltam ${faltam} ${faltam === 1 ? 'ponto' : 'pontos'} para a cesta básica.`;
  const relatos = pontos.relatos || 0;
  const confirmacoes = pontos.confirmacoes || 0;

  return (
    <Link className={'progresso' + (liberada ? ' progresso--liberada' : '')} to="/pontos" aria-label={`${feitos} de ${meta} pontos. ${frase} Ver seus pontos.`}>
      <span className="progresso__brilho" aria-hidden="true" />
      <svg className="progresso__anel" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={R} className="progresso__trilho" />
        <circle
          cx="50" cy="50" r={R}
          className="progresso__carga"
          strokeDasharray={VOLTA}
          strokeDashoffset={cheio ? VOLTA * (1 - feitos / meta) : VOLTA}
        />
      </svg>
      <span className="progresso__centro" aria-hidden="true">
        <IconEstrela width={22} height={22} />
        <b>{feitos}<small>/{meta}</small></b>
      </span>

      <span className="progresso__texto">
        <span className="progresso__rotulo">Sua cesta básica</span>
        <b className="progresso__frase">{frase}</b>
        <span className="progresso__casas" aria-hidden="true">
          {Array.from({ length: meta }, (_, i) => (
            <i key={i} className={i < feitos ? 'is-on' : ''} style={{ transitionDelay: `${300 + i * 120}ms` }} data-cheio={cheio || undefined} />
          ))}
        </span>
        <span className="progresso__conta">
          {relatos} {relatos === 1 ? 'relato' : 'relatos'} · {confirmacoes} {confirmacoes === 1 ? 'confirmação' : 'confirmações'}
        </span>
      </span>
      <IconSeta className="progresso__seta" width={18} height={18} aria-hidden="true" />
    </Link>
  );
}
