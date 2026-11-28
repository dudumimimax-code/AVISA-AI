import { useEffect, useRef, useState } from 'react';
import { CONFIG } from '../config';

function carregarGoogle() {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = resolve;
    s.onerror = () => reject(new Error('Não foi possível carregar o login do Google. Confira a internet.'));
    document.head.appendChild(s);
  });
}

// Com VITE_GOOGLE_CLIENT_ID: botão oficial do Google. Sem ele: botão de demonstração.
// Em ambos os casos entrega ao app uma "credencial" (id_token) para o backend conferir.
export default function GoogleButton({ onCredencial, onErro, desabilitado }) {
  const alvo = useRef(null);
  const [pronto, setPronto] = useState(false);
  const real = Boolean(CONFIG.GOOGLE_CLIENT_ID);

  useEffect(() => {
    if (!real) return;
    let cancelado = false;
    carregarGoogle()
      .then(() => {
        if (cancelado || !alvo.current) return;
        window.google.accounts.id.initialize({
          client_id: CONFIG.GOOGLE_CLIENT_ID,
          callback: ({ credential }) => onCredencial(credential),
        });
        window.google.accounts.id.renderButton(alvo.current, {
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          locale: 'pt-BR',
          width: Math.min(alvo.current.offsetWidth || 320, 400),
        });
        setPronto(true);
      })
      .catch((e) => onErro?.(e.message));
    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [real]);

  if (!real) {
    return (
      <div className="google">
        <button type="button" className="btn btn--primary" disabled={desabilitado} onClick={() => onCredencial('demo')}>
          Entrar com Google (demonstração)
        </button>
        <p className="meta">Modo demonstração: nenhuma conta real é usada.</p>
      </div>
    );
  }
  return (
    <div className="google" aria-busy={!pronto}>
      <div ref={alvo} className="google__alvo" style={{ pointerEvents: desabilitado ? 'none' : 'auto', opacity: desabilitado ? 0.5 : 1 }} />
    </div>
  );
}
