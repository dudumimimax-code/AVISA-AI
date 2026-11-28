import { useEffect, useRef, useState } from 'react';
import { IconCamera } from './Icons';

// Abre a câmera traseira no celular; no computador abre o seletor de arquivos.
// `arquivo` vem de fora para a prévia continuar lá quando a pessoa muda de etapa.
export default function PhotoCapture({ arquivo, onChange, rotulo = 'Tirar foto', rotuloTrocar = 'Tirar outra foto' }) {
  const ref = useRef(null);
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!arquivo) {
      setPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(arquivo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [arquivo]);

  function aoEscolher(e) {
    const escolhido = e.target.files?.[0];
    if (escolhido) onChange(escolhido);
  }

  return (
    <div className="photo">
      <input ref={ref} type="file" accept="image/*" capture="environment" onChange={aoEscolher} hidden />
      {preview ? (
        <>
          <img className="photo__img" src={preview} alt="Foto do problema que você tirou" />
          <button type="button" className="btn btn--ghost" onClick={() => ref.current.click()}>
            <IconCamera /> {rotuloTrocar}
          </button>
        </>
      ) : (
        <button type="button" className="btn btn--photo" onClick={() => ref.current.click()}>
          <IconCamera width={44} height={44} />
          <span>{rotulo}</span>
        </button>
      )}
    </div>
  );
}
