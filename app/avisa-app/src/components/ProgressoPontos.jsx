import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { IconEstrela, IconSeta } from './Icons';

// Cartão de progresso do Início: pontos e nível de fiscal. Não promete prêmio nenhum (decisão do Carlos,
// 01/12/2026: só se promete o que se pode entregar). O anel enche até o próximo nível; uma casinha por ponto.
// A cada CONFIG.PONTOS_META pontos (o `meta` que vem da API) sobe um nível. Tocar leva à aba Pontos.
const R = 40;
const VOLTA = 2 * Math.PI * R;
export const NIVEIS = ['Vizinho atento', 'Fiscal do bairro', 'Fiscal de Cotia', 'Guardião de Cotia'];

export default function ProgressoPontos({ pontos, link = true }) {
  const porNivel = pontos.meta || 5;
  const total = pontos.total || 0;
  const nivel = Math.floor(total / porNivel) + 1;
  const nome = NIVEIS[Math.min(nivel, NIVEIS.length) - 1];
  const feitos = total % porNivel; // pontos dentro do nível atual
  const faltam = porNivel - feitos;
  const Caixa = link ? Link : 'div'; // na própria aba Pontos o cartão não é link
  const [cheio, setCheio] = useState(false); // o anel enche ao aparecer
  useEffect(() => {
    const t = requestAnimationFrame(() => setCheio(true));
    return () => cancelAnimationFrame(t);
  }, []);

  const proximo = total === 0
    ? 'Seu primeiro ponto está a um relato de distância.'
    : `${faltam === 1 ? 'Falta 1 ponto' : `Faltam ${faltam} pontos`} para o nível ${nivel + 1}.`; // espaço que não quebra: "nível 3" fica junto
  const relatos = pontos.relatos || 0;
  const confirmacoes = pontos.confirmacoes || 0;

  return (
    <Caixa className="progresso" {...(link ? { to: '/pontos' } : {})} aria-label={`${total} ${total === 1 ? 'ponto' : 'pontos'}. Nível ${nivel}, ${nome}. ${proximo}${link ? ' Ver seus pontos.' : ''}`}>
      <span className="progresso__brilho" aria-hidden="true" />
      <svg className="progresso__anel" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={R} className="progresso__trilho" />
        <circle
          cx="50" cy="50" r={R}
          className="progresso__carga"
          strokeDasharray={VOLTA}
          strokeDashoffset={cheio ? VOLTA * (1 - feitos / porNivel) : VOLTA}
        />
      </svg>
      <span className="progresso__centro" aria-hidden="true">
        <IconEstrela width={22} height={22} />
        <b>{total}</b>
        <small>{total === 1 ? 'ponto' : 'pontos'}</small>
      </span>

      <span className="progresso__texto">
        <span className="progresso__rotulo">Nível {nivel}</span>
        <b className="progresso__frase">{nome}</b>
        <span className="progresso__casas" aria-hidden="true">
          {Array.from({ length: porNivel }, (_, i) => (
            <i key={i} className={i < feitos ? 'is-on' : ''} style={{ transitionDelay: `${300 + i * 120}ms` }} data-cheio={cheio || undefined} />
          ))}
        </span>
        <span className="progresso__conta">{proximo}</span>
        <span className="progresso__conta">
          {relatos} {relatos === 1 ? 'relato' : 'relatos'} · {confirmacoes} {confirmacoes === 1 ? 'confirmação' : 'confirmações'}
        </span>
      </span>
      {link && <IconSeta className="progresso__seta" width={18} height={18} aria-hidden="true" />}
    </Caixa>
  );
}
