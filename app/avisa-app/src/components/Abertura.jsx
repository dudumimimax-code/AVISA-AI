import { useEffect, useState } from 'react';
import { useApp } from '../state/AppContext';

// Tela de abertura: fundo azul, a marca entra com impacto e a frase fica um instante.
// Aparece uma vez por visita (sessionStorage): reabrir a aba no pitch mostra de novo; navegar dentro do app não.
// Toque em qualquer lugar pula.
const DURACAO_MS = 10000; // tempo de ler a frase com calma e sentir que o app está abrindo
const SAIDA_MS = 450;
const CHAVE = 'avisa:abertura-vista';

export default function Abertura() {
  const [fase, setFase] = useState(() => (sessionStorage.getItem(CHAVE) ? 'fim' : 'entrando'));
  const { terminarAbertura } = useApp();

  // Começou a sumir: o app já pode pedir o GPS (AppContext espera por isso).
  useEffect(() => {
    if (fase !== 'entrando') terminarAbertura();
  }, [fase, terminarAbertura]);

  useEffect(() => {
    if (fase !== 'entrando') return undefined;
    sessionStorage.setItem(CHAVE, '1');
    const t = setTimeout(() => setFase('saindo'), DURACAO_MS);
    return () => clearTimeout(t);
  }, [fase]);

  useEffect(() => {
    if (fase !== 'saindo') return undefined;
    const t = setTimeout(() => setFase('fim'), SAIDA_MS);
    return () => clearTimeout(t);
  }, [fase]);

  if (fase === 'fim') return null;
  return (
    <div
      className={'abertura' + (fase === 'saindo' ? ' abertura--saindo' : '')}
      role="dialog"
      aria-label="AVISA.AÍ, o aplicativo dos 300 mil fiscais"
      onClick={() => setFase('saindo')}
    >
      <div className="abertura__marca" aria-hidden="true">
        AVISA<span>.</span>AÍ
      </div>
      <i className="abertura__traco" aria-hidden="true" />
      <p className="abertura__frase">
        O aplicativo dos <b>300 mil fiscais</b>.
      </p>
      <p className="abertura__sub">Cotia inteira de olho na cidade.</p>
      <span className="abertura__pular">Toque para entrar</span>
      <i className="abertura__carga" style={{ animationDuration: `${DURACAO_MS}ms` }} aria-hidden="true" />
    </div>
  );
}
