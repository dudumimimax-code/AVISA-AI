import { useCallback, useEffect, useRef, useState } from 'react';
import { CONFIG } from '../config';
import { formatarData } from '../services/blog';
import { IconCesta, IconCheck, IconJornal, IconSeta, IconSetaEsq } from './Icons';

// Selo fixo por tipo: patrocinador sempre aparece como "Patrocinado".
// Só o card do AVISA.AÍ aceita selo vindo dos dados ("Resolvido", etc.).
const TIPOS = {
  noticia: { Icone: IconJornal, selo: 'Notícia' },
  patrocinador: { Icone: IconCesta, selo: 'Patrocinado' },
  avisa: { Icone: IconCheck, selo: null },
};

const movimentoReduzido = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

export default function Carrossel({ itens, intervaloMs = CONFIG.BLOG_INTERVALO_MS }) {
  const total = itens.length;
  const [atual, setAtual] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [reduzido] = useState(movimentoReduzido); // quem pediu menos movimento navega só pelas setas
  const toqueX = useRef(null);

  const ir = useCallback((n) => setAtual(((n % total) + total) % total), [total]);

  // Troca sozinho a cada 5 s. A contagem recomeça a cada troca, inclusive a manual.
  useEffect(() => {
    if (total < 2 || pausado || reduzido) return undefined;
    const t = setTimeout(() => setAtual((a) => (a + 1) % total), intervaloMs);
    return () => clearTimeout(t);
  }, [atual, total, pausado, reduzido, intervaloMs]);

  useEffect(() => {
    if (total && atual >= total) setAtual(0);
  }, [total, atual]);

  if (!total) return null;

  const i = Math.min(atual, total - 1);
  const item = itens[i];
  const tipo = TIPOS[item.tipo] || TIPOS.noticia;
  const { Icone } = tipo;
  // notícias de terceiros alternam duas cores de azul
  const alternado = item.tipo === 'noticia' && itens.slice(0, i).filter((x) => x.tipo === 'noticia').length % 2 === 1;
  const meta = [item.fonte, formatarData(item.data)].filter(Boolean).join(' · ');

  const conteudo = (
    <>
      <div className={'slide__arte' + (item.imagem ? ' slide__arte--foto' : '')}>
        {item.imagem ? <img src={item.imagem} alt="" loading="lazy" /> : <Icone />}
        {item.credito && <small className="slide__credito">{item.credito}</small>}
        <span className="slide__selo">{tipo.selo || item.selo || 'AVISA.AÍ'}</span>
      </div>
      <div className="slide__texto">
        <h3>{item.titulo}</h3>
        {meta && <p className="meta">{meta}</p>}
      </div>
    </>
  );

  const aoTocar = (e) => {
    toqueX.current = e.touches[0].clientX;
    setPausado(true);
  };
  const aoSoltar = (e) => {
    const dx = e.changedTouches[0].clientX - (toqueX.current ?? e.changedTouches[0].clientX);
    toqueX.current = null;
    if (Math.abs(dx) > 40) ir(i + (dx < 0 ? 1 : -1)); // deslizar para o lado também navega
    setPausado(false);
  };

  return (
    <section
      className="carrossel"
      aria-roledescription="carrossel"
      aria-label="Em destaque"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={(e) => e.target.matches(':focus-visible') && setPausado(true)} // teclado pausa; clique do mouse não trava
      onBlur={() => setPausado(false)}
      onTouchStart={aoTocar}
      onTouchEnd={aoSoltar}
      onTouchCancel={() => setPausado(false)}
    >
      <div className="carrossel__topo">
        <h2 className="sub">Em destaque</h2>
        <span className="meta">{i + 1} de {total}</span>
      </div>

      <article
        key={item.id}
        className={`card slide slide--${item.tipo}${alternado ? ' slide--alt' : ''}`}
        aria-roledescription="slide"
        aria-label={`${i + 1} de ${total}`}
        aria-live={pausado || reduzido ? 'polite' : 'off'}
      >
        {item.url ? (
          <a className="slide__link" href={item.url} target="_blank" rel="noopener noreferrer">
            {conteudo}
            <span className="sr-only">(abre em outra aba)</span>
          </a>
        ) : (
          conteudo
        )}
      </article>

      {total > 1 && (
        <div className="carrossel__controles">
          <button type="button" className="seta" aria-label="Destaque anterior" onClick={() => ir(i - 1)}>
            <IconSetaEsq />
          </button>
          <div className="bolinhas">
            {itens.map((x, k) => (
              <button
                key={x.id}
                type="button"
                className={'bolinha' + (k === i ? ' is-active' : '')}
                aria-label={`Ir para o destaque ${k + 1}`}
                aria-current={k === i ? 'true' : undefined}
                onClick={() => ir(k)}
              >
                <i />
              </button>
            ))}
          </div>
          <button type="button" className="seta" aria-label="Próximo destaque" onClick={() => ir(i + 1)}>
            <IconSeta />
          </button>
        </div>
      )}
    </section>
  );
}
