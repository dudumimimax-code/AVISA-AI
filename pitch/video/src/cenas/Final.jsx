import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Som } from '../sons';
import { Celular2D, COR, entre, FONTE, tela, useMola } from '../comum';

const LOGO = 190; // quadro em que entra o logo (a fala "Cotia já tem 300 mil fiscais" começa junto)

// Cena 6 (52–63 s): o que a população ganha (blog do bairro e brindes) e o logo AVISA.AÍ
export default function Final() {
  const frame = useCurrentFrame();
  const fim = entre(frame, [LOGO, LOGO + 20], [0, 1]);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 35%, ${COR.azulMedio}, ${COR.texto} 75%)`, fontFamily: FONTE }}>
      <div style={{ opacity: 1 - fim }}>
        <Populacao frame={frame} />
      </div>
      {fim > 0 && <Logo frame={frame - LOGO} op={fim} />}
      {/* sons */}
      <Som de={10} arquivo="swoosh-sobe" volume={0.45} />
      <Som de={70} arquivo="swoosh-sobe" volume={0.45} />
      <Som de={118} arquivo="pop" volume={0.4} />
      <Som de={122} arquivo="plim-3" volume={0.35} />
      <Som de={LOGO} arquivo="logo" volume={0.5} />
    </AbsoluteFill>
  );
}

function Coluna({ de, x, src, titulo, sub, inclina, children }) {
  const frame = useCurrentFrame();
  const m = useMola(de, { damping: 16 });
  const texto = entre(frame, [de + 12, de + 26], [0, 1]);
  return (
    <div style={{ position: 'absolute', left: x, top: 170, width: 520, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{ position: 'relative', transform: `translateY(${(1 - m) * 900}px) rotate(${inclina}deg)` }}>
        <Celular2D largura={290} src={src} />
        {children}
      </div>
      <div style={{ marginTop: 34, textAlign: 'center', opacity: texto, transform: `translateY(${(1 - texto) * 16}px)` }}>
        <div style={{ fontSize: 40, fontWeight: 800, color: COR.branco }}>{titulo}</div>
        <div style={{ fontSize: 26, color: COR.linha, marginTop: 6 }}>{sub}</div>
      </div>
    </div>
  );
}

function Populacao({ frame }) {
  const titulo = entre(frame, [0, 14], [0, 1]);
  const cupom = useMola(118, { damping: 13 });
  const nota = entre(frame, [150, 164], [0, 1]);
  return (
    <>
      <div style={{ position: 'absolute', top: 64, left: 0, right: 0, textAlign: 'center', opacity: titulo, transform: `translateY(${(1 - titulo) * -16}px)` }}>
        <span style={{ fontSize: 30, fontWeight: 700, letterSpacing: '.14em', color: COR.sinal }}>E QUEM MORA GANHA</span>
      </div>

      <Coluna de={10} x={390} src={tela('10-blog')} titulo="Um blog do bairro" sub="Meio ambiente e saúde perto de você" inclina={-2} />

      <Coluna de={70} x={1010} src={tela('09-pontos')} titulo="Pontos que viram brindes" sub="Cupons do comércio local e cesta básica" inclina={2}>
        {/* cupom de parceiro (nome genérico, como no app) */}
        <div
          style={{
            position: 'absolute', left: 150, top: 330, width: 450, transform: `scale(${cupom}) rotate(${(1 - cupom) * 10 - 3}deg)`, transformOrigin: 'left center',
            background: COR.branco, borderRadius: 20, display: 'flex', overflow: 'hidden', boxShadow: '0 24px 50px rgba(0,0,0,.4)',
          }}
        >
          <div style={{ width: 110, background: COR.sinal, display: 'grid', placeItems: 'center', fontSize: 40, fontWeight: 800, color: COR.texto, borderRight: `4px dashed ${COR.branco}` }}>20%</div>
          <div style={{ padding: '16px 20px' }}>
            <div style={{ fontSize: 18, fontWeight: 700, color: COR.azulMedio }}>Pizzaria Parceira</div>
            <div style={{ fontSize: 26, fontWeight: 800, color: COR.texto, lineHeight: 1.15 }}>Desconto no rodízio</div>
            <div style={{ fontSize: 17, color: COR.texto, marginTop: 4 }}>Confirme 8 relatos para liberar</div>
          </div>
        </div>
      </Coluna>

      <div style={{ position: 'absolute', bottom: 46, left: 0, right: 0, textAlign: 'center', fontSize: 24, color: COR.linha, opacity: nota * 0.9 }}>
        Brindes pagos por patrocinadores locais. A prioridade do atendimento nunca depende de pontos.
      </div>
    </>
  );
}

function Logo({ frame, op }) {
  const m = useMola(0, { damping: 12 });
  const frase = entre(frame, [12, 26], [0, 1]);
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', opacity: op }}>
      <div style={{ textAlign: 'center', transform: `scale(${0.8 + m * 0.2})` }}>
        <div style={{ fontSize: 190, fontWeight: 900, color: COR.branco, letterSpacing: '.02em' }}>
          AVISA<span style={{ color: COR.sinal }}>.AÍ</span>
        </div>
        <div style={{ height: 12, width: 520 * m, background: COR.sinal, margin: '0 auto 40px', borderRadius: 6 }} />
        <div style={{ fontSize: 60, fontWeight: 700, color: COR.branco, opacity: frase, transform: `translateY(${(1 - frase) * 20}px)` }}>
          Cotia já tem 300 mil fiscais. Falta o app.
        </div>
      </div>
    </div>
  );
}
