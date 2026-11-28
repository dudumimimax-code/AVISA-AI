import { useEffect, useRef, useState } from 'react';
import { IconCamera } from './Icons';
import { CONFIG } from '../config';

// Ordem que a IA espera (ia/README.md): de longe, de perto, com algo que dê escala. As demais são outros ângulos.
export const GUIA_FOTOS = [
  { nome: 'De longe', dica: 'Mostre o local' },
  { nome: 'De perto', dica: 'Mostre o detalhe' },
  { nome: 'Com escala', dica: 'Pé, pneu ou garrafa ao lado, para mostrar o tamanho' },
  { nome: 'Outro ângulo', dica: 'Opcional' },
  { nome: 'Mais um ângulo', dica: 'Opcional' },
];

export function Miniatura({ arquivo, alt }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    const novo = URL.createObjectURL(arquivo);
    setUrl(novo);
    return () => URL.revokeObjectURL(novo);
  }, [arquivo]);
  return url && <img className="photo__img" src={url} alt={alt} />;
}

// Abre a câmera traseira no celular; no computador abre o seletor de arquivos. Uma foto por vez.
// A lista fica com quem chama, para continuar lá quando a pessoa muda de etapa.
export default function PhotoCapture({ fotos, onChange }) {
  const ref = useRef(null);
  const posicao = useRef(0);
  const proxima = fotos.length < CONFIG.FOTOS_MAXIMO ? GUIA_FOTOS[fotos.length] : null;

  function abrir(i) {
    posicao.current = i;
    ref.current.click();
  }

  function aoEscolher(e) {
    const escolhido = e.target.files?.[0];
    e.target.value = ''; // permite escolher o mesmo arquivo de novo
    if (!escolhido) return;
    const lista = [...fotos];
    lista[posicao.current] = escolhido;
    onChange(lista);
  }

  return (
    <div className="photo">
      <input ref={ref} type="file" accept="image/*" capture="environment" onChange={aoEscolher} hidden />

      {fotos.map((arquivo, i) => (
        <figure key={i} className="photo__item">
          <figcaption>
            Foto {i + 1}: {GUIA_FOTOS[i].nome}
          </figcaption>
          <Miniatura arquivo={arquivo} alt={`Foto ${i + 1} do problema`} />
          <div className="photo__acoes">
            <button type="button" className="link" onClick={() => abrir(i)}>Trocar foto {i + 1}</button>
            {/* só a última sai, para as outras não mudarem de lugar na ordem */}
            {i === fotos.length - 1 && (
              <button type="button" className="link" onClick={() => onChange(fotos.slice(0, -1))}>Remover foto {i + 1}</button>
            )}
          </div>
        </figure>
      ))}

      {proxima && (
        <button type="button" className={'btn btn--photo' + (fotos.length ? ' btn--photo-menor' : '')} onClick={() => abrir(fotos.length)}>
          <IconCamera width={36} height={36} />
          <span>{fotos.length ? `Adicionar: ${proxima.nome}` : 'Tirar foto de longe'}</span>
          <small>{proxima.dica}</small>
        </button>
      )}
    </div>
  );
}
