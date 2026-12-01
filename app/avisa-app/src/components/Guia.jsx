import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../state/AppContext';
import { load, save } from '../services/storage';

// Guia de primeira visita de uma aba (Tasks, Blog, Pontos): sem tela azul, em cima da própria tela.
// Escurece de leve tudo menos a parte explicada (um "recorte" iluminado) e mostra um balão curto ao lado.
// 2 ou 3 passos, "Pular" sempre à mão. Aparece uma vez por aparelho e por aba (localStorage `guia-<id>`).
// Espera as boas-vindas terminarem e o conteúdo carregar (o alvo existir) antes de começar.
//
// passos: [{ alvo: '.seletor', titulo, texto }]. Alvo que não aparece em 4 s: o passo vira balão no centro.
const FOLGA = 8; // espaço em volta do recorte
const ESPERA_ALVO_MS = 4000;
const TOPO_PX = 72; // altura da barra do topo + folga
const BALAO_PX = 220; // altura aproximada do balão
const NAV_PX = 84; // barra de baixo

export default function Guia({ id, passos }) {
  const { aberturaPronta, tutorialFeito } = useApp();
  const chave = `guia-${id}`;
  const [passo, setPasso] = useState(() => (load(chave, false) ? -1 : null)); // null = ainda não começou; -1 = visto
  const [caixa, setCaixa] = useState(null); // retângulo do alvo na tela

  // começa um instante depois de a tela abrir (a pessoa vê a aba antes da explicação)
  useEffect(() => {
    if (passo !== null || !aberturaPronta || !tutorialFeito) return undefined;
    const t = setTimeout(() => setPasso(0), 700);
    return () => clearTimeout(t);
  }, [passo, aberturaPronta, tutorialFeito]);

  const atual = passo >= 0 ? passos[passo] : null;

  const medir = useCallback(() => {
    const el = atual?.alvo && document.querySelector(atual.alvo);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    setCaixa({ top: r.top - FOLGA, left: Math.max(4, r.left - FOLGA), width: Math.min(r.width + FOLGA * 2, window.innerWidth - 8), height: Math.min(r.height + FOLGA * 2, window.innerHeight - TOPO_PX - BALAO_PX - NAV_PX) });
    return true;
  }, [atual]);

  // acha o alvo (pode ainda estar carregando), rola até ele e acompanha rolagem e tamanho da tela
  useLayoutEffect(() => {
    if (!atual) return undefined;
    setCaixa(null);
    let desistiu = false;
    const inicio = Date.now();
    let t;
    const procurar = () => {
      const el = atual.alvo && document.querySelector(atual.alvo);
      if (el) {
        // alvo logo abaixo da barra do topo: sobra espaço embaixo para o balão
        window.scrollBy({ top: el.getBoundingClientRect().top - TOPO_PX, behavior: 'smooth' });
        t = setTimeout(medir, 380);
      } else if (Date.now() - inicio < ESPERA_ALVO_MS) {
        t = setTimeout(procurar, 200);
      } else {
        desistiu = true;
      }
    };
    procurar();
    const re = () => !desistiu && medir();
    window.addEventListener('resize', re);
    window.addEventListener('scroll', re, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener('resize', re);
      window.removeEventListener('scroll', re, true);
    };
  }, [atual, medir]);

  const fechar = useCallback(() => {
    save(chave, true);
    setPasso(-1);
  }, [chave]);

  useEffect(() => {
    if (!atual) return undefined;
    const tecla = (e) => e.key === 'Escape' && fechar();
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [atual, fechar]);

  if (!atual) return null;
  const ultimo = passo === passos.length - 1;
  const avancar = () => (ultimo ? fechar() : setPasso(passo + 1));

  // balão embaixo do recorte se couber; senão em cima se couber; senão preso acima da barra de baixo; sem alvo, no centro
  const altura = window.innerHeight;
  const embaixo = caixa && caixa.top + caixa.height + 12 + BALAO_PX < altura - NAV_PX;
  const emCima = caixa && !embaixo && caixa.top - 12 - BALAO_PX > 8;
  const balaoEstilo = !caixa
    ? { top: '50%', transform: 'translateY(-50%)' }
    : embaixo
      ? { top: caixa.top + caixa.height + 12 }
      : emCima
        ? { bottom: altura - caixa.top + 12 }
        : { bottom: NAV_PX };

  return createPortal(
    <div className="coach" role="dialog" aria-modal="true" aria-labelledby="coach-titulo">
      {caixa ? (
        <>
          {/* quatro faixas escuras em volta do recorte (uma sombra gigante falha em alguns navegadores) */}
          <span className="coach__sombra" style={{ top: 0, left: 0, right: 0, height: Math.max(0, caixa.top) }} aria-hidden="true" />
          <span className="coach__sombra" style={{ top: caixa.top + caixa.height, left: 0, right: 0, bottom: 0 }} aria-hidden="true" />
          <span className="coach__sombra" style={{ top: caixa.top, left: 0, width: caixa.left, height: caixa.height }} aria-hidden="true" />
          <span className="coach__sombra" style={{ top: caixa.top, left: caixa.left + caixa.width, right: 0, height: caixa.height }} aria-hidden="true" />
          <span className="coach__recorte" style={caixa} aria-hidden="true" />
        </>
      ) : (
        <span className="coach__fundo" aria-hidden="true" />
      )}
      <div className={'coach__balao' + (embaixo ? ' coach__balao--baixo' : emCima ? ' coach__balao--cima' : '')} style={balaoEstilo} key={passo}>
        <span className="coach__passos" aria-label={`Passo ${passo + 1} de ${passos.length}`}>
          {passos.map((_, i) => <i key={i} className={i === passo ? 'on' : ''} />)}
        </span>
        <b id="coach-titulo">{atual.titulo}</b>
        <p>{atual.texto}</p>
        <div className="coach__acoes">
          {!ultimo && <button type="button" className="coach__pular" onClick={fechar}>Pular</button>}
          <button type="button" className="coach__ok" onClick={avancar} autoFocus>{ultimo ? 'Entendi' : 'Próximo'}</button>
        </div>
      </div>
    </div>,
    document.body
  );
}
