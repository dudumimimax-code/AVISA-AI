import { useApp } from '../state/AppContext';

// Moldura das telas: barra do topo (com "voltar" opcional), cabeçalho ou faixa azul, corpo e rodapé.
export default function Screen({ titulo, subtitulo, barra = 'AVISA.AÍ', voltar, hero, topo, classe = '', children, rodape }) {
  const { usuario, sair } = useApp();
  return (
    <main className={`screen ${classe}`}>
      <div className="barra">
        {voltar && (
          <button type="button" className="barra__voltar" onClick={voltar} aria-label="Voltar">
            ←
          </button>
        )}
        <span>{barra}</span>
        {/* Sair sempre à vista nas telas principais (as de etapa têm "voltar" e ficam sem ele) */}
        {usuario && !voltar && (
          <button type="button" className="barra__sair" onClick={sair}>
            Sair
          </button>
        )}
      </div>
      {topo}
      {hero ? (
        <header className="hero">{hero}</header>
      ) : (
        <header className="screen__head">
          <h1>{titulo}</h1>
          {subtitulo && <p className="lead">{subtitulo}</p>}
        </header>
      )}
      <div className="screen__body">{children}</div>
      {rodape && <div className="screen__foot">{rodape}</div>}
    </main>
  );
}
