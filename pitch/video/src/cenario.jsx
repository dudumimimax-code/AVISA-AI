import { useMemo } from 'react';
import * as THREE from 'three';

// Cenário de bairro de Cotia, todo feito em código (low-poly): céu com sol, morros com mata,
// casas com telhado de duas águas, caixa d'água e muro, postes com fiação, grama e pássaros.

// Aleatório com semente: o mesmo cenário em todo quadro e em todo render
export function sorteio(semente) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const HORIZONTE = '#d3e3e6'; // névoa azul-esverdeada de serra

// ---------- céu e sol ----------
export function Ceu() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          topo: { value: new THREE.Color('#5b9bd8') },
          meio: { value: new THREE.Color('#a9d0ee') },
          baixo: { value: new THREE.Color('#e9ece0') },
        },
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader:
          'uniform vec3 topo; uniform vec3 meio; uniform vec3 baixo; varying vec3 vP;' +
          'void main(){ float h = clamp(vP.y, 0.0, 1.0); vec3 c = mix(baixo, meio, smoothstep(0.0, 0.18, h)); c = mix(c, topo, smoothstep(0.18, 0.7, h)); gl_FragColor = vec4(c, 1.0); }',
      }),
    []
  );
  return (
    <>
      <mesh material={material} renderOrder={-10}>
        <sphereGeometry args={[400, 32, 16]} />
      </mesh>
      {/* sol com brilho, atrás dos morros à direita */}
      <group position={[90, 55, -260]}>
        <mesh>
          <circleGeometry args={[9, 40]} />
          <meshBasicMaterial color="#fff7dc" fog={false} toneMapped={false} />
        </mesh>
        {[18, 30, 48].map((r, i) => (
          <mesh key={r} position={[0, 0, -0.5 - i]}>
            <circleGeometry args={[r, 40]} />
            <meshBasicMaterial color="#ffe6a8" transparent opacity={[0.35, 0.18, 0.08][i]} fog={false} toneMapped={false} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </>
  );
}

export function Luzes() {
  return (
    <>
      <hemisphereLight args={['#d8ecff', '#6f8f4e', 0.95]} />
      <directionalLight
        position={[9, 11, -6]} intensity={2.4} color="#fff0d2" castShadow
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004}
        shadow-camera-left={-16} shadow-camera-right={16} shadow-camera-top={16} shadow-camera-bottom={-16} shadow-camera-far={60}
      />
      <directionalLight position={[-6, 4, 8]} intensity={0.35} color="#cfe4ff" />
    </>
  );
}

// ---------- vegetação ----------
const VERDES = ['#3f7d3a', '#4f8f3f', '#2f6b35', '#5c9a45', '#3a7444', '#6aa24c'];

export function Arvore({ tipo = 0, escala = 1, cor = VERDES[0], ...props }) {
  return (
    <group scale={escala} {...props}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.1, 0.9, 6]} />
        <meshStandardMaterial color="#6b4a2f" roughness={0.9} />
      </mesh>
      {tipo === 0 && (
        <>
          <mesh position={[0, 1.2, 0]} castShadow>
            <icosahedronGeometry args={[0.55, 0]} />
            <meshStandardMaterial color={cor} flatShading roughness={0.85} />
          </mesh>
          <mesh position={[0.28, 1.0, 0.12]} castShadow>
            <icosahedronGeometry args={[0.36, 0]} />
            <meshStandardMaterial color={cor} flatShading roughness={0.85} />
          </mesh>
        </>
      )}
      {tipo === 1 && (
        <mesh position={[0, 1.35, 0]} castShadow>
          <coneGeometry args={[0.5, 1.5, 7]} />
          <meshStandardMaterial color={cor} flatShading roughness={0.85} />
        </mesh>
      )}
      {tipo === 2 && (
        // copa larga e baixa, como ipê/sibipiruna de calçada
        <mesh position={[0, 1.15, 0]} scale={[1.3, 0.7, 1.3]} castShadow>
          <dodecahedronGeometry args={[0.55, 0]} />
          <meshStandardMaterial color={cor} flatShading roughness={0.85} />
        </mesh>
      )}
    </group>
  );
}

// Morros cobertos de mata ao fundo (Cotia tem muito verde)
export function Morros() {
  const morros = useMemo(() => {
    const r = sorteio(7);
    const lista = [];
    for (let i = 0; i < 9; i++) {
      lista.push({ x: -70 + i * 18 + r() * 8, z: -38 - r() * 22, s: 14 + r() * 12, h: 0.35 + r() * 0.25, cor: ['#4d7f45', '#5b8c4c', '#43723f', '#6a9a55'][i % 4] });
    }
    return lista;
  }, []);
  const mata = useMemo(() => {
    const r = sorteio(21);
    return Array.from({ length: 260 }, () => {
      const m = morros[Math.floor(r() * morros.length)];
      const ang = r() * Math.PI * 2;
      const dist = Math.sqrt(r()) * m.s * 0.85;
      const x = m.x + Math.cos(ang) * dist;
      const z = m.z + Math.sin(ang) * dist * 0.5 + 6;
      const altura = Math.max(0, m.s * m.h * Math.sqrt(Math.max(0, 1 - (dist / m.s) ** 2)));
      return { x, z, y: altura, s: 1.6 + r() * 1.6, tipo: r() < 0.3 ? 1 : 0, cor: VERDES[Math.floor(r() * VERDES.length)] };
    });
  }, [morros]);
  return (
    <>
      {morros.map((m, i) => (
        <mesh key={i} position={[m.x, 0, m.z]} scale={[m.s, m.s * m.h, m.s * 0.6]} receiveShadow>
          <sphereGeometry args={[1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color={m.cor} flatShading roughness={1} />
        </mesh>
      ))}
      {mata.map((a, i) => (
        <Arvore key={i} position={[a.x, a.y - 0.3, a.z]} escala={a.s} tipo={a.tipo} cor={a.cor} />
      ))}
    </>
  );
}

// Tufos de grama e moitas
export function Grama({ area = [-20, 20, 2.7, 9], quantidade = 160, semente = 3 }) {
  const tufos = useMemo(() => {
    const r = sorteio(semente);
    const [x0, x1, z0, z1] = area;
    return Array.from({ length: quantidade }, () => ({ x: x0 + r() * (x1 - x0), z: z0 + r() * (z1 - z0), s: 0.5 + r() * 0.9, moita: r() < 0.15, cor: VERDES[Math.floor(r() * VERDES.length)] }));
  }, [area, quantidade, semente]);
  return tufos.map((t, i) =>
    t.moita ? (
      <mesh key={i} position={[t.x, 0.15 * t.s, t.z]} scale={[t.s * 0.5, t.s * 0.32, t.s * 0.5]} castShadow>
        <icosahedronGeometry args={[0.6, 0]} />
        <meshStandardMaterial color={t.cor} flatShading roughness={0.9} />
      </mesh>
    ) : (
      <group key={i} position={[t.x, 0, t.z]} scale={t.s * 0.22}>
        {[-0.25, 0, 0.25].map((dx, k) => (
          <mesh key={k} position={[dx, 0.35, (k - 1) * 0.1]} rotation={[0, 0, dx * 0.8]}>
            <coneGeometry args={[0.12, 0.8, 4]} />
            <meshStandardMaterial color={t.cor} flatShading roughness={0.9} />
          </mesh>
        ))}
      </group>
    )
  );
}

// ---------- casas ----------
const PAREDES = ['#f2e2c4', '#e9c9a8', '#d7e6ef', '#f6efe2', '#dfe8cd', '#f1cfc7', '#e8d7a8', '#cfdbe3'];
const TELHADOS = ['#b4553a', '#a4492f', '#8e8c86', '#c0603e'];
const MUROS = ['#e8e1d3', '#d9cdb8', '#cfc6b6', '#efe7da'];

function Telhado({ largura, fundo, altura, cor }) {
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    const b = fundo / 2 + 0.12;
    s.moveTo(-b, 0);
    s.lineTo(b, 0);
    s.lineTo(0, altura);
    s.lineTo(-b, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: largura + 0.24, bevelEnabled: false });
    g.translate(0, 0, -(largura + 0.24) / 2);
    g.rotateY(Math.PI / 2);
    return g;
  }, [largura, fundo, altura]);
  return (
    <mesh geometry={geo} castShadow receiveShadow>
      <meshStandardMaterial color={cor} flatShading roughness={0.8} />
    </mesh>
  );
}

function Janela({ x, y, z, l = 0.42, a = 0.36 }) {
  return (
    <group position={[x, y, z]}>
      <mesh position={[0, 0, 0.012]}>
        <boxGeometry args={[l + 0.08, a + 0.08, 0.03]} />
        <meshStandardMaterial color="#fbfaf6" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0, 0.03]}>
        <planeGeometry args={[l, a]} />
        <meshStandardMaterial color="#5f86a8" roughness={0.15} metalness={0.4} />
      </mesh>
      <mesh position={[0, 0, 0.035]}>
        <boxGeometry args={[0.025, a, 0.01]} />
        <meshStandardMaterial color="#fbfaf6" />
      </mesh>
    </group>
  );
}

function Muro({ largura, lado, cor, z }) {
  const L = largura / 2, gw = 0.8;
  const gx = lado * (L - 0.5);
  const trechos = [[-L, gx - gw / 2], [gx + gw / 2, L]].filter(([a, b]) => b - a > 0.05);
  return (
    <group position={[0, 0, z]}>
      {trechos.map(([a, b]) => (
        <mesh key={a} position={[(a + b) / 2, 0.3, 0]} castShadow receiveShadow>
          <boxGeometry args={[b - a, 0.6, 0.1]} />
          <meshStandardMaterial color={cor} roughness={0.95} />
        </mesh>
      ))}
      <mesh position={[gx, 0.3, 0]}>
        <boxGeometry args={[gw, 0.58, 0.04]} />
        <meshStandardMaterial color="#3d4650" metalness={0.5} roughness={0.5} />
      </mesh>
    </group>
  );
}

// Casa com a frente virada para +z: telhado de duas águas, caixa d'água, janelas, porta e muro com portão
export function CasaBR({ i = 0, largura = 1.9, fundo = 1.6, sobrado = false, ...props }) {
  const r = useMemo(() => sorteio(100 + i), [i]);
  const v = useMemo(() => ({ parede: PAREDES[Math.floor(r() * PAREDES.length)], telhado: TELHADOS[Math.floor(r() * TELHADOS.length)], muro: MUROS[Math.floor(r() * MUROS.length)], caixa: r() < 0.7, portaoX: r() < 0.5 ? -1 : 1 }), [r]);
  const h = sobrado ? 2.3 : 1.25;
  const f = fundo / 2;
  return (
    <group {...props}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[largura, h, fundo]} />
        <meshStandardMaterial color={v.parede} roughness={0.9} />
      </mesh>
      {/* faixa de laje entre os andares */}
      {sobrado && (
        <mesh position={[0, 1.18, 0]}>
          <boxGeometry args={[largura + 0.04, 0.07, fundo + 0.04]} />
          <meshStandardMaterial color="#fbfaf6" roughness={0.7} />
        </mesh>
      )}
      <group position={[0, h, 0]}>
        <Telhado largura={largura} fundo={fundo} altura={0.55} cor={v.telhado} />
      </group>
      {v.caixa && (
        <mesh position={[largura * 0.25, h + 0.42, -0.1]} castShadow>
          <cylinderGeometry args={[0.2, 0.17, 0.3, 12]} />
          <meshStandardMaterial color="#2f6fb3" roughness={0.4} />
        </mesh>
      )}
      {/* frente */}
      <mesh position={[-largura * 0.25, 0.38, f + 0.005]}>
        <planeGeometry args={[0.34, 0.72]} />
        <meshStandardMaterial color="#7a5238" roughness={0.7} />
      </mesh>
      <Janela x={largura * 0.2} y={0.62} z={f} />
      {sobrado && (
        <>
          <Janela x={-largura * 0.22} y={1.72} z={f} />
          <Janela x={largura * 0.22} y={1.72} z={f} />
        </>
      )}
      {/* muro baixo com portão, típico das casas de Cotia */}
      <Muro largura={largura} lado={v.portaoX} cor={v.muro} z={f + 0.55} />
    </group>
  );
}

// Poste de concreto com cruzeta
export function Poste(props) {
  return (
    <group {...props}>
      <mesh position={[0, 1.7, 0]} castShadow>
        <cylinderGeometry args={[0.045, 0.07, 3.4, 8]} />
        <meshStandardMaterial color="#b9b5ad" roughness={0.9} />
      </mesh>
      <mesh position={[0, 3.15, 0]}>
        <boxGeometry args={[0.06, 0.06, 0.9]} />
        <meshStandardMaterial color="#8d887f" />
      </mesh>
    </group>
  );
}

// Fios entre postes (linha reta levemente abaixo do topo)
export function Fios({ xs, z, alturas = [3.12, 2.9] }) {
  const linhas = useMemo(() => {
    const out = [];
    alturas.forEach((h, k) => {
      for (let i = 0; i < xs.length - 1; i++) {
        const dz = (k - 0.5) * 0.6;
        out.push({ a: [xs[i], h, z + dz], b: [xs[i + 1], h, z + dz] });
      }
    });
    return out;
  }, [xs, z, alturas]);
  return linhas.map(({ a, b }, i) => {
    const meio = [(a[0] + b[0]) / 2, a[1] - 0.08, a[2]];
    const comp = Math.abs(b[0] - a[0]);
    return (
      <mesh key={i} position={meio} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.008, 0.008, comp, 4]} />
        <meshBasicMaterial color="#2b2b2b" />
      </mesh>
    );
  });
}

// ---------- pássaros ----------
function Passaro({ frame, fase, x0, y0, z, vel, escala = 1 }) {
  const asa = Math.sin(frame * 0.55 + fase) * 0.7;
  const x = x0 + frame * vel;
  const y = y0 + Math.sin(frame * 0.05 + fase) * 0.25;
  return (
    <group position={[x, y, z]} scale={escala} rotation={[0, vel > 0 ? 0 : Math.PI, 0]}>
      <mesh>
        <boxGeometry args={[0.18, 0.04, 0.05]} />
        <meshBasicMaterial color="#2d3338" />
      </mesh>
      {[-1, 1].map((lado) => (
        <group key={lado} position={[0, 0, lado * 0.02]} rotation={[lado * asa, 0, 0]}>
          <mesh position={[0, 0, lado * 0.16]}>
            <boxGeometry args={[0.1, 0.012, 0.3]} />
            <meshBasicMaterial color="#2d3338" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function Passaros({ frame }) {
  const bando = [
    { fase: 0, x0: -16, y0: 6.2, z: -9, vel: 0.07 },
    { fase: 1.3, x0: -16.8, y0: 6.6, z: -9.6, vel: 0.07 },
    { fase: 2.1, x0: -17.4, y0: 6.0, z: -8.6, vel: 0.07 },
    { fase: 0.7, x0: -18.2, y0: 6.9, z: -10, vel: 0.07 },
    { fase: 2.8, x0: 14, y0: 8.2, z: -16, vel: -0.05, escala: 1.4 },
    { fase: 1.9, x0: 15.2, y0: 8.6, z: -16.5, vel: -0.05, escala: 1.4 },
  ];
  return bando.map((p, i) => <Passaro key={i} frame={frame} {...p} />);
}
