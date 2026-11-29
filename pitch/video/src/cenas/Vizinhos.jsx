import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Som } from '../sons';
import { ThreeCanvas } from '@remotion/three';
import { Celular2D, COR, entre, FONTE, Legenda, Personagem, tela, useModelo, Carro, useCarros, Redesenhar } from '../comum';
import { Bairro, Camera } from './Rua';

const BURACO = [0.6, 0, 0.7];

// Cena 4 (30–42 s): o celular de uma vizinha perto vibra; ela vai até lá e confirma com foto
export default function Vizinhos() {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const { gltf } = useModelo();
  const carros = useCarros();
  const vibra = frame > 20 && frame < 95;
  const andando = frame >= 95 && frame < 235;
  const vx = entre(frame, [95, 235], [5.4, 2.0]);
  const vz = entre(frame, [95, 235], [-1.9, 0.9]);
  const ergue = entre(frame, [240, 256], [0, 1]);
  const flash = frame >= 262 && frame < 272 ? 1 - (frame - 262) / 10 : 0;
  const raio = entre(frame, [10, 60], [0.2, 7]);
  const camX = entre(frame, [0, 360], [-1.5, 1.5]);
  return (
    <AbsoluteFill>
      <ThreeCanvas width={width} height={height} shadows camera={{ fov: 42, position: [camX, 7.5, 9.5] }}>
        <Camera x={camX} y={entre(frame, [0, 360], [8, 5.5])} z={entre(frame, [0, 360], [10, 7.5])} alvo={[1.6, 0, 0.4]} />
        <Bairro frame={frame} />
        <Redesenhar chave={`${!!gltf}-${carros.filter(Boolean).length}`} />
        <Carro modelo={carros[2]} cor="#2f6db5" x={entre(frame, [0, 200], [-14, 14], { easing: (t) => t })} z={0.75} buraco={[0.6, 0.7, 0.62]} />
        <Carro modelo={carros[0]} cor="#d64545" sentido={-1} x={entre(frame, [150, 360], [16, -14], { easing: (t) => t })} z={-0.75} />
        {/* raio de 200 m em volta do buraco */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[BURACO[0], 0.2, BURACO[2]]}>
          <ringGeometry args={[raio - 0.08, raio, 64]} />
          <meshBasicMaterial color={COR.sinal} transparent opacity={entre(frame, [10, 30], [0, 0.9]) * entre(frame, [200, 240], [1, 0.3])} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[BURACO[0], 0.19, BURACO[2]]}>
          <circleGeometry args={[raio, 64]} />
          <meshBasicMaterial color={COR.sinal} transparent opacity={entre(frame, [10, 30], [0, 0.12]) * entre(frame, [200, 240], [1, 0.3])} depthWrite={false} />
        </mesh>
        {/* alfinete no buraco */}
        <group position={[BURACO[0], 1.6 + Math.sin(frame / 8) * 0.08, BURACO[2]]}>
          <mesh>
            <sphereGeometry args={[0.28, 24, 16]} />
            <meshStandardMaterial color={frame > 262 ? COR.verde : COR.sinal} emissive={frame > 262 ? COR.verde : COR.sinal} emissiveIntensity={0.4} />
          </mesh>
          <mesh position={[0, -0.42, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.14, 0.5, 16]} />
            <meshStandardMaterial color={frame > 262 ? COR.verde : COR.sinal} />
          </mesh>
        </group>
        <Personagem
          gltf={gltf} cor="#c2416b" roupa={{ pele: '#8d5a3b', cabelo: '#151515', calca: '#2f3542', sapato: '#f2f2f2' }}
          position={[vx + (vibra ? Math.sin(frame * 2.5) * 0.015 : 0), 0.12, vz]}
          rotation={[0, andando ? -Math.PI / 2 - 0.45 : frame >= 235 ? -Math.PI * 0.75 : 0.3, 0]}
          estado={andando ? 'andando' : 'celular'} t={(andando ? frame - 95 : frame) / fps} celular={vibra ? 0.8 : ergue}
        />
        {vibra && [0, 1, 2].map((k) => {
          const t = ((frame - 20 + k * 10) % 30) / 30;
          return (
            <mesh key={k} position={[vx + 0.25, 1.2, vz + 0.2]} scale={0.15 + t * 0.6}>
              <torusGeometry args={[0.5, 0.04, 8, 32]} />
              <meshBasicMaterial color={COR.sinal} transparent opacity={1 - t} />
            </mesh>
          );
        })}
        {flash > 0 && <pointLight position={[vx - 0.3, 1.3, vz]} intensity={40 * flash} distance={4} color="#ffffff" />}
      </ThreeCanvas>
      <div style={{ position: 'absolute', inset: 0, background: '#fff', opacity: flash * 0.5 }} />
      <Celular2D
        largura={300}
        src={[tela('07-tasks'), { src: tela('08-task-detalhe'), op: entre(frame, [150, 162], [0, 1]) }]}
        style={{ position: 'absolute', right: 80, top: 90, transform: `translateX(${entre(frame, [30, 50], [500, 0])}px) rotate(3deg)` }}
      />
      <Contador frame={frame} />
      <Legenda de={10} ate={190}>Uma vizinha a 200 m recebe o aviso</Legenda>
      <Legenda de={200} ate={360}>Ela confirma com foto, como quem confirma um radar no Waze</Legenda>
      {/* sons */}
      <Som de={10} arquivo="sonar" volume={0.55} />
      <Som de={22} arquivo="vibra" volume={0.45} />
      <Som de={30} arquivo="swoosh" volume={0.35} />
      <Som de={62} arquivo="carro-passando" volume={0.4} />
      <Som de={97} arquivo="buraco" volume={0.7} />
      <Som de={150} arquivo="tap" volume={0.4} />
      <Som de={225} arquivo="carro-passando" volume={0.2} />
      <Som de={261} arquivo="flash" volume={0.6} />
      <Som de={279} arquivo="progresso" volume={0.5} />
    </AbsoluteFill>
  );
}

function Etiqueta({ frame }) {
  const op = entre(frame, [30, 45], [0, 1]) * entre(frame, [180, 195], [1, 0]);
  return (
    <div style={{ position: 'absolute', left: 90, top: 90, fontFamily: FONTE, opacity: op, background: COR.branco, borderRadius: 20, padding: '20px 28px', boxShadow: '0 20px 40px rgba(0,0,0,.2)', borderLeft: `10px solid ${COR.sinal}` }}>
      <div style={{ fontSize: 26, fontWeight: 700, color: COR.azulMedio }}>AVISA.AÍ · agora</div>
      <div style={{ fontSize: 38, fontWeight: 800, color: COR.texto }}>Buraco na rua a 200 m de você</div>
      <div style={{ fontSize: 28, color: COR.texto }}>Pode confirmar com uma foto? Vale 1 ponto.</div>
    </div>
  );
}

function Contador({ frame }) {
  if (frame < 262) return null;
  const n = Math.min(10, 1 + Math.floor(entre(frame, [272, 340], [0, 9.99])));
  const op = entre(frame, [262, 274], [0, 1]);
  return (
    <div style={{ position: 'absolute', left: 90, top: 90, fontFamily: FONTE, opacity: op, background: COR.branco, borderRadius: 20, padding: '22px 30px', boxShadow: '0 20px 40px rgba(0,0,0,.2)', minWidth: 520 }}>
      <div style={{ fontSize: 30, fontWeight: 700, color: COR.azulMedio }}>Confirmações dos vizinhos</div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 14 }}>
        <span style={{ fontSize: 86, fontWeight: 800, color: n === 10 ? COR.verde : COR.texto }}>{n}/10</span>
        {n === 10 && <span style={{ fontSize: 36, fontWeight: 800, color: COR.verde }}>✓ confirmado</span>}
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} style={{ width: 36, height: 12, borderRadius: 6, background: i < n ? COR.verde : COR.azulClaro }} />
        ))}
      </div>
    </div>
  );
}
