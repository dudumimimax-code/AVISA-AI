import { useEffect, useState } from 'react';
import { IconCesta, IconIA, IconLocal } from './Icons';

const movimentoReduzido = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

// Carrossel pequeno na etapa das fotos: onde você está, o que acontece depois e o ponto que o relato vale.
// Troca sozinho a cada 5 s (para quem pediu menos movimento, só pelas bolinhas).
export default function AvisosRelato({ local, gps, faltamPontos, confirmacoes }) {
  const [atual, setAtual] = useState(0);
  const [reduzido] = useState(movimentoReduzido);

  const avisos = [
    {
      id: 'local',
      Icone: IconLocal,
      titulo: 'Onde você está',
      texto:
        gps.estado === 'ok'
          ? local
          : gps.estado === 'buscando'
            ? 'Procurando sua localização pelo GPS…'
            : 'Sem GPS agora: o relato vai com um local aproximado.',
    },
    {
      id: 'depois',
      Icone: IconIA,
      titulo: 'O que acontece depois',
      texto: `A IA analisa as fotos em segundos. Se ela ficar em dúvida, ${confirmacoes} vizinhos confirmam antes de seguir para a prefeitura.`,
    },
    {
      id: 'ponto',
      Icone: IconCesta,
      titulo: 'Vale ponto',
      texto:
        faltamPontos > 0
          ? `Relato aceito vale +1 ponto. Faltam ${faltamPontos} para a cesta básica.`
          : 'Relato aceito vale +1 ponto. Sua cesta básica já está liberada!',
    },
  ];

  useEffect(() => {
    if (reduzido) return undefined;
    const t = setTimeout(() => setAtual((a) => (a + 1) % avisos.length), 5000);
    return () => clearTimeout(t);
  }, [atual, reduzido, avisos.length]);

  const { Icone, titulo, texto, id } = avisos[atual];
  return (
    <section className="avisos" aria-roledescription="carrossel" aria-label="Informações do relato">
      <div key={id} className="avisos__item" aria-live={reduzido ? 'polite' : 'off'}>
        <span className="avisos__icone"><Icone width={22} height={22} /></span>
        <span>
          <b>{titulo}</b>
          <span>{texto}</span>
        </span>
      </div>
      <div className="avisos__bolinhas">
        {avisos.map((a, k) => (
          <button
            key={a.id}
            type="button"
            className={'bolinha' + (k === atual ? ' is-active' : '')}
            aria-label={`Mostrar: ${a.titulo}`}
            aria-current={k === atual ? 'true' : undefined}
            onClick={() => setAtual(k)}
          >
            <i />
          </button>
        ))}
      </div>
    </section>
  );
}
