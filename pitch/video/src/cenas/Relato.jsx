import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Som } from '../sons';
import { ThreeCanvas } from '@remotion/three';
import { Celular3D, COR, entre, FONTE, Legenda, useMola, useTexturas } from '../comum';

const TELAS = ['02-categoria', '03-fotos', '04-revisao', '05-analisando', '06-resultado'];
// quadro (local) em que cada tela entra
const TROCAS = [0, 75, 165, 252, 312]; // no ritmo da voz: escolhe, tira as fotos, GPS/envia, IA

// Cenas 2 e 3 (9–27 s): o relato no celular e a resposta da IA
export default function Relato() {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const tex = useTexturas(TELAS);

  let atual = 0;
  TROCAS.forEach((t, i) => { if (frame >= t) atual = i; });
  const proxima = Math.min(atual + 1, TELAS.length - 1);
  const mistura = proxima !== atual ? entre(frame, [TROCAS[proxima] - 10, TROCAS[proxima]], [0, 1]) : 0;

  const entra = useMola(0, { damping: 16, mass: 0.9 });
  const y = (1 - entra) * -3.2;
  const giroY = (1 - entra) * 1.2 + Math.sin(frame / 50) * 0.08 + 0.18;
  const FLASHES = [95, 120, 145]; // as 3 fotos, quando a voz diz "tira três fotos"
  const flash = FLASHES.reduce((m, f) => (frame >= f && frame < f + 8 ? Math.max(m, (1 - (frame - f) / 8) * 0.6) : m), 0);

  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 30% 45%, ${COR.azulMedio}, ${COR.texto} 70%)` }}>
      <ThreeCanvas width={width} height={height} camera={{ fov: 30, position: [0, 0, 5.2] }}>
        <ambientLight intensity={1.1} />
        <directionalLight position={[3, 4, 5]} intensity={1.4} />
        {tex && (
          <Celular3D
            position={[-1.15, y, 0]}
            rotation={[-0.05, giroY, 0.03]}
            scale={1.25}
            textura={tex[TELAS[atual]]}
            texturaB={tex[TELAS[proxima]]}
            mistura={mistura}
            brilho={flash}
          />
        )}
      </ThreeCanvas>
      <Passos frame={frame} />
      <CartaoIA frame={frame} />
      <Legenda de={256} ate={540} lado="direita">A IA confere as fotos em segundos</Legenda>
      {/* sons */}
      <Som de={0} arquivo="swoosh-sobe" volume={0.45} />
      <Som de={67} arquivo="tap" volume={0.4} />
      {FLASHES.map((f) => <Som key={f} de={f - 1} arquivo="flash" volume={0.6} />)}
      <Som de={158} arquivo="tap" volume={0.4} />
      <Som de={243} arquivo="envio" volume={0.5} />
      <Som de={255} arquivo="analisando" volume={0.22} />
      {ITENS_IA.map(([f], i) => <Som key={f} de={f} arquivo={`plim-${i + 1}`} volume={0.4} />)}
      <Som de={DECISAO} arquivo="aviso" volume={0.45} />
    </AbsoluteFill>
  );
}

function Passos({ frame }) {
  const passos = [
    [0, '1', 'Escolhe o problema', 'Buraco, lixo, esgoto ou desmatamento'],
    [75, '2', 'Tira 3 fotos no local', 'De longe, de perto e com escala'],
    [165, '3', 'Confere e envia', 'O GPS do celular marca o lugar'],
  ];
  const sai = entre(frame, [236, 250], [1, 0]);
  return (
    <div style={{ position: 'absolute', left: 1030, top: 210, width: 780, fontFamily: FONTE, opacity: sai }}>
      {passos.map(([de, n, titulo, sub]) => {
        const ativo = frame >= de;
        const op = entre(frame, [de, de + 12], [0.25, 1]);
        const dx = entre(frame, [de, de + 14], [30, 0]);
        return (
          <div key={n} style={{ display: 'flex', gap: 28, alignItems: 'center', marginBottom: 48, opacity: op, transform: `translateX(${dx}px)` }}>
            <div style={{ width: 96, height: 96, borderRadius: 48, display: 'grid', placeItems: 'center', fontSize: 50, fontWeight: 800, background: ativo ? COR.sinal : 'transparent', border: `4px solid ${COR.sinal}`, color: COR.texto, flex: 'none' }}>{n}</div>
            <div>
              <div style={{ fontSize: 54, fontWeight: 800, color: COR.branco }}>{titulo}</div>
              <div style={{ fontSize: 32, color: COR.linha, marginTop: 4 }}>{sub}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// a voz diz "se as fotos são reais, se mostram o mesmo lugar e se fica em Cotia" entre os quadros ~368 e ~486
const ITENS_IA = [
  [372, '✓', 'Nenhuma foto repetida ou da internet'],
  [412, '✓', 'As 3 fotos mostram o mesmo lugar'],
  [452, '✓', 'Local dentro de Cotia'],
  [478, '✓', 'Categoria: buraco · nível II'],
];
const DECISAO = 500;

function CartaoIA({ frame }) {
  const de = 252;
  if (frame < de) return null;
  const op = entre(frame, [de, de + 14], [0, 1]);
  const dy = entre(frame, [de, de + 16], [40, 0]);
  const analisando = frame < 312;
  const itens = ITENS_IA;
  const decisao = entre(frame, [DECISAO, DECISAO + 16], [0, 1]);
  return (
    <div style={{ position: 'absolute', left: 1010, top: 170, width: 820, fontFamily: FONTE, opacity: op, transform: `translateY(${dy}px)` }}>
      <div style={{ background: COR.branco, borderRadius: 28, padding: '36px 44px', boxShadow: '0 30px 60px rgba(0,0,0,.3)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, fontSize: 40, fontWeight: 800, color: COR.azul }}>
          <span style={{ width: 22, height: 22, borderRadius: 11, background: analisando ? COR.sinal : COR.verde, boxShadow: analisando ? `0 0 0 ${8 + Math.sin(frame / 3) * 6}px rgba(239,159,39,.25)` : 'none' }} />
          {analisando ? 'IA analisando as 3 fotos…' : 'IA analisou as 3 fotos'}
        </div>
        {analisando && (
          <div style={{ height: 10, background: COR.azulClaro, borderRadius: 5, marginTop: 26, overflow: 'hidden' }}>
            <div style={{ width: `${entre(frame, [de, 312], [5, 100])}%`, height: '100%', background: COR.sinal }} />
          </div>
        )}
        <div style={{ marginTop: 18 }}>
          {itens.map(([d, s, t]) => (
            <div key={t} style={{ display: 'flex', gap: 18, alignItems: 'center', fontSize: 34, color: COR.texto, padding: '10px 0', opacity: entre(frame, [d, d + 10], [0, 1]), transform: `translateX(${entre(frame, [d, d + 12], [20, 0])}px)` }}>
              <b style={{ color: COR.verde, fontSize: 38, width: 34 }}>{s}</b>{t}
            </div>
          ))}
        </div>
      </div>
      <div
        style={{
          marginTop: 30, opacity: decisao, transform: `scale(${0.9 + decisao * 0.1})`, transformOrigin: 'left center',
          background: COR.sinal, color: COR.texto, borderRadius: 24, padding: '26px 40px', fontSize: 44, fontWeight: 800,
        }}
      >
        Ficou em dúvida? Os vizinhos confirmam.
        <div style={{ fontSize: 30, fontWeight: 600, marginTop: 6 }}>Só segue para a prefeitura o que foi confirmado</div>
      </div>
    </div>
  );
}
