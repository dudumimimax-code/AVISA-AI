import { useEffect, useRef, useState } from 'react';
import { CATEGORIAS, NIVEIS, STATUS } from './analise.js';
import { dataBR } from './formato.js';
import { PrevisaoRelato } from './Agravamento.jsx';

// Autor e licença das fotos de exemplo do Wikimedia Commons (as demais não têm crédito registrado).
import CREDITOS from '../public/fotos/creditos.json';

const CAT = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c]));

/** Foto do relato: a cópia local da API; se não houver, o link do Drive. Sem foto, nada. */
export function Foto({ r, className, imediata = false }) {
  const [falhou, setFalhou] = useState(false);
  if (r.fotoLocal && !falhou) {
    return <img className={className} src={r.fotoLocal} alt={`Foto do relato: ${CAT[r.categoria].rotulo}`} loading={imediata ? 'eager' : 'lazy'} onError={() => setFalhou(true)} />;
  }
  return <div className={`${className} foto--vazia`}>{r.foto ? 'Foto só no Drive' : 'Sem foto'}</div>;
}

/** Ficha simples de um relato: foto grande, o essencial e mais nada. */
export default function Detalhe({ r, risco, aoFechar }) {
  const caixa = useRef(null);
  // Abre uma vez só. Trocar de relato com a ficha aberta só troca o conteúdo: antes, a troca fechava a janela,
  // o evento 'close' chegava depois e tirava a ficha da tela (um toque no mapa dispara dois cliques).
  useEffect(() => {
    const dialogo = caixa.current;
    if (!dialogo.open) dialogo.showModal();
  }, []);

  const cat = CAT[r.categoria];
  return (
    <dialog ref={caixa} className="detalhe" onClose={aoFechar} onClick={(e) => e.target === caixa.current && aoFechar()} aria-labelledby="detalhe-titulo">
      <Foto r={r} className="detalhe__foto" imediata />
      {CREDITOS[r.fotoLocal] && (
        <p className="detalhe__credito">
          Foto de exemplo: <a href={CREDITOS[r.fotoLocal].pagina} target="_blank" rel="noopener noreferrer">{CREDITOS[r.fotoLocal].autor}</a>, {CREDITOS[r.fotoLocal].licenca}, via Wikimedia Commons
        </p>
      )}
      <div className="detalhe__corpo">
        <h2 id="detalhe-titulo"><i className="ponto" style={{ background: cat.cor }} />{cat.rotulo}</h2>
        <p className="detalhe__linha">
          <span className={`nivel nivel--${r.nivel}`}>{NIVEIS[r.nivel]}</span>
          <span>{STATUS[r.status]}</span>
          {r.real ? <span className="selo-real">Relato real</span> : <span className="selo-ficticio">Exemplo fictício</span>}
        </p>
        <p>{r.bairro} · {dataBR(r.data)}</p>
        {r.justificativa && <p className="detalhe__ia"><b>A IA viu:</b> {r.justificativa}</p>}
        <p className="nota">Protocolo {r.protocolo}{r.confianca ? ` · confiança da IA ${Math.round(r.confianca * 100)}%` : ''}</p>
        {risco && <PrevisaoRelato r={r} a={risco} />}
        <div className="botoes">
          {r.foto && <a className="botao" href={r.foto} target="_blank" rel="noopener noreferrer">Abrir no Drive</a>}
          <button type="button" className="botao botao--forte" onClick={aoFechar} autoFocus>Fechar</button>
        </div>
      </div>
    </dialog>
  );
}
