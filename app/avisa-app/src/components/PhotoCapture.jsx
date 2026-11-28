import { useEffect, useRef, useState } from 'react';
import { IconCamera } from './Icons';

// Abre a câmera traseira no celular; no computador abre o seletor de arquivos.
export default function PhotoCapture({ onChange, rotulo = 'Tirar foto', rotuloTrocar = 'Tirar outra foto' }) {
  const ref = useRef(null);
  const [preview, setPreview] = useState(null);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  function aoEscolher(e) {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;
    setPreview(URL.createObjectURL(arquivo));
    onChange(arquivo);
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
