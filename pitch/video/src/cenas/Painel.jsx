import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { Som } from '../sons';
import { COR, entre, FONTE, Legenda, tela, useMola } from '../comum';

// ponto do Centro de Cotia na captura 20-painel.png (3200 x 1800), em fração da imagem
const PONTO = { x: 1392 / 3200, y: 784 / 1800 };
const W = 1560, H = W * (1800 / 3200);

// Cena 5 (42–52 s): o ponto aparece no mapa do painel com protocolo e foto
export default function Painel() {
  const frame = useCurrentFrame();
  const entra = useMola(0, { damping: 18 });
  const zoom = entre(frame, [40, 120], [1, 1.9]);
  const px = PONTO.x * W, py = PONTO.y * H;
  const pino = useMola(110, { damping: 9, mass: 0.6 });
  return (
    <AbsoluteFill style={{ background: `linear-gradient(160deg, ${COR.azulClaro}, #c9def2)` }}>
      {/* monitor */}
      <div style={{ position: 'absolute', left: (1920 - W) / 2 - 20, top: 60, transform: `translateY(${(1 - entra) * 700}px)` }}>
        <div style={{ padding: 20, background: '#0b1b2b', borderRadius: 26, boxShadow: '0 40px 90px rgba(4,44,83,.35)' }}>
          <div style={{ width: W, height: H, overflow: 'hidden', borderRadius: 10, position: 'relative', background: '#fff' }}>
            <div style={{ position: 'absolute', inset: 0, transformOrigin: `${px}px ${py}px`, transform: `scale(${zoom})` }}>
              <Img src={tela('20-painel')} style={{ width: W, height: H }} />
              {frame >= 110 && (
                <div style={{ position: 'absolute', left: px, top: py, transform: `translate(-50%, -100%) scale(${pino / zoom})`, transformOrigin: '50% 100%' }}>
                  <div style={{ position: 'absolute', left: '50%', bottom: -10, width: 60, height: 60, marginLeft: -30, borderRadius: 30, border: `4px solid ${COR.vermelho}`, opacity: 1 - ((frame % 30) / 30), transform: `scale(${0.4 + (frame % 30) / 20})` }} />
                  <svg width="70" height="92" viewBox="0 0 24 32"><path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 20 12 20s12-11 12-20C24 5.4 18.6 0 12 0z" fill={COR.vermelho} /><circle cx="12" cy="12" r="5" fill="#fff" /></svg>
                </div>
              )}
            </div>
          </div>
        </div>
        <div style={{ width: 260, height: 60, margin: '0 auto', background: 'linear-gradient(#24364a, #0b1b2b)', clipPath: 'polygon(15% 0, 85% 0, 100% 100%, 0 100%)' }} />
      </div>
      <Ficha frame={frame} />
      <Legenda de={20} ate={270}>A secretaria ganha um painel: foto, local e protocolo no mapa</Legenda>
      {/* sons */}
      <Som de={0} arquivo="swoosh-sobe" volume={0.4} />
      <Som de={40} arquivo="zoom" volume={0.45} />
      <Som de={110} arquivo="pino" volume={0.55} />
      <Som de={135} arquivo="swoosh" volume={0.35} />
      <Som de={200} arquivo="pop" volume={0.35} />
    </AbsoluteFill>
  );
}

function Ficha({ frame }) {
  const de = 135;
  const m = useMola(de, { damping: 15 });
  if (frame < de) return null;
  const fiscal = entre(frame, [200, 215], [0, 1]);
  return (
    <div style={{ position: 'absolute', right: 120, top: 150, width: 560, fontFamily: FONTE, transform: `translateX(${(1 - m) * 700}px)` }}>
      <div style={{ background: COR.branco, borderRadius: 24, overflow: 'hidden', boxShadow: '0 30px 70px rgba(0,0,0,.3)' }}>
        <Img src={staticFile('fotos/buraco_03.jpg')} style={{ width: '100%', height: 270, objectFit: 'cover', objectPosition: 'center 22%', display: 'block' }} />
        <div style={{ padding: '24px 30px' }}>
          <div style={{ fontSize: 40, fontWeight: 800, color: COR.texto }}>Buraco na rua</div>
          <div style={{ display: 'inline-block', marginTop: 10, padding: '4px 16px', borderRadius: 999, background: COR.sinalClaro, fontSize: 26, fontWeight: 700, color: COR.texto }}>Nível II · médio</div>
          <div style={{ fontSize: 24, color: COR.azulMedio, marginTop: 16 }}>Protocolo</div>
          <div style={{ fontSize: 38, fontWeight: 800, color: COR.texto, letterSpacing: '.02em' }}>COTIA-2026-000201</div>
          <div style={{ fontSize: 26, color: COR.verde, fontWeight: 700, marginTop: 10 }}>✓ Confirmado por 10 vizinhos</div>
        </div>
      </div>
      <div style={{ marginTop: 22, opacity: fiscal, transform: `translateY(${(1 - fiscal) * 20}px)`, background: COR.azul, color: COR.branco, borderRadius: 20, padding: '20px 28px', fontSize: 32, fontWeight: 700, borderLeft: `10px solid ${COR.sinal}` }}>
        O fiscal vai direto ao ponto, sem rodar a cidade procurando
      </div>
    </div>
  );
}
