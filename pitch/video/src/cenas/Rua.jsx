import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import { Buraco, COR, entre, FONTE, Legenda, Personagem, useModelo, Carro, useCarros, Redesenhar } from '../comum';
import { Arvore, CasaBR, Ceu, Fios, Grama, HORIZONTE, Luzes, Morros, Passaros, Poste } from '../cenario';
import { Som } from '../sons';

export const BURACO = [0.6, 0, 0.7];

// Bairro de Cotia: casas de um lado, mata ao fundo, rua com postes e grama do lado de cá
export function Bairro({ frame = 0 }) {
  const postes = [-15, -9, -3, 3, 9, 15];
  return (
    <>
      <Ceu />
      <fog attach="fog" args={[HORIZONTE, 30, 120]} />
      <Luzes />
      <Morros />
      <Passaros frame={frame} />
      {/* chão, rua, calçadas e faixa */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[200, 200]} />
        <meshStandardMaterial color="#8db46f" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]} receiveShadow>
        <planeGeometry args={[200, 3.2]} />
        <meshStandardMaterial color="#55595f" roughness={0.95} />
      </mesh>
      {[-1, 1].map((l) => (
        <mesh key={l} position={[0, 0.06, l * 2.1]} receiveShadow>
          <boxGeometry args={[200, 0.12, 1]} />
          <meshStandardMaterial color="#cdc7bb" roughness={0.95} />
        </mesh>
      ))}
      {Array.from({ length: 30 }, (_, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-29 + i * 2, 0.008, 0]}>
          <planeGeometry args={[0.9, 0.08]} />
          <meshStandardMaterial color="#efe3b0" />
        </mesh>
      ))}
      {/* casas (frente para a rua) */}
      {Array.from({ length: 13 }, (_, i) => (
        <CasaBR key={i} i={i} position={[-15.6 + i * 2.6, 0, -4.25]} largura={2.1} sobrado={i % 4 === 1} />
      ))}
      <Grama area={[-18, 18, -3.0, -2.75]} quantidade={60} semente={11} />
      {/* árvores de calçada e postes com fiação */}
      {[-13.5, -7.2, -1.8, 4.6, 10.4, 16].map((x, i) => (
        <Arvore key={x} position={[x, 0.12, -2.35]} tipo={i % 3 === 1 ? 0 : 2} escala={1.05 + (i % 2) * 0.2} cor={['#3f7d3a', '#5c9a45', '#4f8f3f'][i % 3]} />
      ))}
      {postes.map((x) => <Poste key={x} position={[x, 0.12, -1.75]} />)}
      <Fios xs={postes} z={-1.75} />
      {/* lado de cá: gramado com moitas e algumas árvores */}
      <Grama area={[-18, 18, 2.75, 10]} quantidade={220} semente={3} />
      {[-9, -4.5, 7.5, 12].map((x, i) => (
        <Arvore key={x} position={[x, 0, 4.4 + (i % 2) * 1.2]} tipo={i % 2} escala={1.3} cor={['#4f8f3f', '#3a7444'][i % 2]} />
      ))}
      <Buraco position={BURACO} />
    </>
  );
}

// Câmera que segue x/y/z a cada quadro
export function Camera({ x, y, z, alvo = [0, 0.6, 0] }) {
  const { camera } = useThree();
  camera.position.set(x, y, z);
  camera.lookAt(...alvo);
  return null;
}

// Cena 1 (0–9 s): o gancho. Um carro cai no buraco (tranco e câmera tremendo), a câmera abre,
// o morador chega, aponta para o buraco e pega o celular.
const BATIDA = 39; // quadro em que a roda da frente cai no buraco (a de trás cai 5 quadros depois)
export default function Rua() {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const { gltf } = useModelo();
  const carros = useCarros();

  // câmera: começa rente ao chão, perto do buraco, e abre para o plano geral
  const abre = entre(frame, [52, 115], [0, 1]);
  const fecha = entre(frame, [225, 270], [0, 1]);
  const lerp = (a, b, t) => a + (b - a) * t;
  const tremor = frame >= BATIDA && frame < BATIDA + 22 ? Math.exp(-(frame - BATIDA) / 6) * 0.07 : 0;
  const camX = lerp(lerp(3.0, -0.9, abre), -0.2, fecha) + Math.sin(frame * 2.1) * tremor;
  const camY = lerp(lerp(0.5, 2.3, abre), 1.7, fecha) + Math.cos(frame * 2.7) * tremor;
  const camZ = lerp(lerp(3.3, 7.4, abre), 5.2, fecha);
  const alvo = [lerp(lerp(0.2, 0.2, abre), -0.4, fecha), lerp(0.3, 0.75, abre), lerp(0.75, 0.9, abre)];

  // morador: entra andando, para, aponta para o buraco e pega o celular
  const x = entre(frame, [45, 140], [-5.2, -0.7]);
  const andando = frame >= 45 && frame < 140;
  const vira = entre(frame, [140, 152], [Math.PI / 2, Math.PI * 0.42]); // de perfil para o buraco, braço do lado da câmera
  const estado = andando ? 'andando' : frame < 226 ? 'parado' : 'celular';
  const t = (andando ? frame - 45 : frame < 226 ? frame - 140 : frame - 226) / fps;
  const aponta = Math.min(entre(frame, [148, 160], [0, 1]), entre(frame, [216, 226], [1, 0])); // aponta por ~2 s

  return (
    <AbsoluteFill>
      <ThreeCanvas width={width} height={height} shadows camera={{ fov: 40, position: [camX, camY, camZ], far: 1000 }}>
        <Camera x={camX} y={camY} z={camZ} alvo={alvo} />
        <Bairro frame={frame} />
        <Redesenhar chave={`${!!gltf}-${carros.filter(Boolean).length}`} />
        {/* o carro do gancho cai no buraco; outro passa na outra mão depois */}
        <Carro modelo={carros[0]} cor="#3d78c2" x={entre(frame, [0, 90], [-12.4, 14], { easing: (v) => v })} z={0.75} buraco={[BURACO[0], BURACO[2], 0.62]} />
        <Carro modelo={carros[1]} cor="#e2b52b" sentido={-1} x={entre(frame, [110, 270], [16, -16], { easing: (v) => v })} z={-0.75} />
        {frame >= 40 && (
          <Personagem
            gltf={gltf} cor="#2f6fb3" roupa={{ pele: '#c68b59', cabelo: '#2b1d14', calca: '#3b5470', sapato: '#2a2a2a' }} position={[x, 0.12, 1.75]} rotation={[0, andando ? Math.PI / 2 : vira, 0]}
            estado={estado} t={t} apontar={aponta} alvo={[BURACO[0], 0.55, BURACO[2]]}
          />
        )}
        {/* anel pulsando em volta do buraco enquanto o morador aponta */}
        {aponta > 0 && [0, 1].map((k) => {
          const p = ((frame - 150 + k * 12) % 24) / 24;
          return (
            <mesh key={k} rotation={[-Math.PI / 2, 0, 0]} position={[BURACO[0], 0.03, BURACO[2]]} scale={0.8 + p * 0.7}>
              <ringGeometry args={[0.72, 0.8, 48]} />
              <meshBasicMaterial color={COR.sinal} transparent opacity={(1 - p) * aponta} toneMapped={false} depthWrite={false} />
            </mesh>
          );
        })}
      </ThreeCanvas>
      <Numeros />
      <Legenda de={198} ate={270}>Quem vê primeiro? Quem mora ali.</Legenda>

      {/* sons */}
      <Som de={0} arquivo="carro-passando" volume={0.55} />
      <Som de={BATIDA - 2} arquivo="buraco" volume={0.95} />
      <Som de={110} arquivo="carro-passando" volume={0.25} />
      <Som de={70} arquivo="pop" volume={0.3} />
      <Som de={138} arquivo="pop" volume={0.3} />
      <Som de={150} arquivo="tap" volume={0.4} />
      <Som de={228} arquivo="swoosh-sobe" volume={0.4} />
    </AbsoluteFill>
  );
}

// Etiquetas pequenas no canto superior direito (longe do morador), no ritmo da fala:
// a voz diz "300 mil" em ~2,4 s e "três agentes" em ~4,7 s
const FATOS = [
  [70, '300 mil', 'moradores'],
  [138, '3 agentes', 'ambientais para 325 km²', true],
];
function Numeros() {
  const frame = useCurrentFrame();
  const sai = entre(frame, [186, 197], [1, 0]);
  return (
    <div style={{ position: 'absolute', right: 64, top: 56, fontFamily: FONTE, opacity: sai, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 12 }}>
      <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '.14em', color: COR.branco, textShadow: '0 2px 8px rgba(4,44,83,.6)', opacity: entre(frame, [64, 74], [0, 1]) }}>COTIA · SP</div>
      {FATOS.map(([d, n, t, destaque]) => {
        const op = entre(frame, [d, d + 10], [0, 1]);
        const dx = entre(frame, [d, d + 14], [30, 0]);
        return (
          <div
            key={n}
            style={{
              opacity: op, transform: `translateX(${dx}px)`, display: 'flex', alignItems: 'baseline', gap: 12,
              background: 'rgba(255,255,255,.92)', borderRadius: 14, padding: '10px 22px',
              boxShadow: '0 8px 24px rgba(4,44,83,.15)', borderLeft: `5px solid ${destaque ? COR.vermelho : COR.sinal}`,
            }}
          >
            <span style={{ fontSize: 40, fontWeight: 800, color: destaque ? COR.vermelho : COR.texto }}>{n}</span>
            <span style={{ fontSize: 24, fontWeight: 600, color: COR.texto }}>{t}</span>
          </div>
        );
      })}
      <div style={{ fontSize: 16, color: COR.branco, textShadow: '0 1px 4px rgba(4,44,83,.7)', opacity: entre(frame, [148, 158], [0, 0.9]), marginRight: 4 }}>Prefeitura de Cotia, nov/2025</div>
    </div>
  );
}
