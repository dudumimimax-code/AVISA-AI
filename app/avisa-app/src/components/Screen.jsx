export default function Screen({ titulo, subtitulo, children, rodape }) {
  return (
    <main className="screen">
      <header className="screen__head">
        <p className="brand">AVISA.AÍ</p>
        <h1>{titulo}</h1>
        {subtitulo && <p className="lead">{subtitulo}</p>}
      </header>
      <div className="screen__body">{children}</div>
      {rodape && <div className="screen__foot">{rodape}</div>}
    </main>
  );
}
