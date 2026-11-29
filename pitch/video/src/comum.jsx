import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as clonarComEsqueleto } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing } from 'remotion';

// Mesmas cores do app (app/avisa-app/src/styles.css)
export const COR = {
  texto: '#042c53',
  azul: '#0c447c',
  azulMedio: '#185fa5',
  azulClaro: '#e6f1fb',
  linha: '#b5d4f4',
  sinal: '#ef9f27',
  sinalClaro: '#fac775',
  verde: '#0f6e56',
  verdeClaro: '#eaf3de',
  vermelho: '#a32d2d',
  branco: '#ffffff',
};
export const FONTE = "'Segoe UI', system-ui, -apple-system, Roboto, sans-serif";

export const tela = (nome) => staticFile(`telas/${nome}.png`);

// Libera o quadro só depois que o React aplicou o estado novo e o three.js redesenhou
function liberarDepois(espera) {
  requestAnimationFrame(() => requestAnimationFrame(() => continueRender(espera)));
}


// Carrega as telas como textura antes do quadro ser renderizado
export function useTexturas(nomes) {
  const [texturas, setTexturas] = useState(null);
  const [espera] = useState(() => delayRender('texturas das telas'));
  useEffect(() => {
    const loader = new THREE.TextureLoader();
    Promise.all(nomes.map((n) => loader.loadAsync(tela(n)))).then((lista) => {
      const mapa = {};
      lista.forEach((t, i) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        mapa[nomes[i]] = t;
      });
      setTexturas(mapa);
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (texturas) liberarDepois(espera); }, [texturas, espera]);
  return texturas;
}

const suave = { easing: Easing.bezier(0.33, 0, 0.2, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
export const entre = (f, [a, b], [x, y], opts = {}) => interpolate(f, [a, b], [x, y], { ...suave, ...opts });

export function useMola(atraso = 0, config = { damping: 14, mass: 0.7 }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - atraso, fps, config });
}

// Legenda grande embaixo: o vídeo precisa funcionar sem som no telão
export function Legenda({ children, de = 0, ate = 9999, lado = 'centro' }) {
  const frame = useCurrentFrame();
  const op = Math.min(entre(frame, [de, de + 10], [0, 1]), entre(frame, [ate - 10, ate], [1, 0]));
  const y = entre(frame, [de, de + 14], [24, 0]);
  return (
    <div
      style={{
        position: 'absolute', left: lado === 'direita' ? 960 : lado === 'esquerda' ? 90 : 0, right: lado === 'esquerda' ? 'auto' : lado === 'direita' ? 60 : 0, bottom: 70,
        display: 'flex', justifyContent: lado === 'centro' ? 'center' : 'flex-start', opacity: op, transform: `translateY(${y}px)`,
      }}
    >
      <div
        style={{
          fontFamily: FONTE, fontSize: 40, fontWeight: 600, color: COR.branco, background: 'rgba(4,44,83,.82)', backdropFilter: 'blur(6px)',
          padding: '16px 32px', borderRadius: 14, borderBottom: `4px solid ${COR.sinal}`, maxWidth: 1500, lineHeight: 1.3, letterSpacing: '.005em',
        }}
      >
        {children}
      </div>
    </div>
  );
}

// Moldura de celular em 2D com a tela real dentro
export function Celular2D({ src, largura = 420, style }) {
  const altura = largura * (844 / 390);
  const borda = largura * 0.045;
  return (
    <div
      style={{
        width: largura + borda * 2, height: altura + borda * 2, padding: borda, borderRadius: largura * 0.14,
        background: '#0b1b2b', boxShadow: '0 40px 80px rgba(0,0,0,.35), inset 0 0 0 3px #2a3d52', ...style,
      }}
    >
      <div style={{ width: largura, height: altura, borderRadius: largura * 0.1, overflow: 'hidden', background: COR.branco, position: 'relative' }}>
        {[].concat(src).map((s, i) => (
          <img key={i} src={typeof s === 'string' ? s : s.src} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: typeof s === 'string' ? 1 : s.op }} />
        ))}
      </div>
    </div>
  );
}

// ---------- 3D ----------

// Corpo do celular com cantos arredondados + a tela real como textura
export function Celular3D({ textura, texturaB, mistura = 0, brilho = 0, ...props }) {
  const corpo = useMemo(() => {
    const w = 0.8, h = 1.68, r = 0.12;
    const s = new THREE.Shape();
    s.moveTo(-w / 2 + r, -h / 2);
    s.lineTo(w / 2 - r, -h / 2);
    s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    s.lineTo(w / 2, h / 2 - r);
    s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    s.lineTo(-w / 2 + r, h / 2);
    s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    s.lineTo(-w / 2, -h / 2 + r);
    s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 4, curveSegments: 12 });
    g.translate(0, 0, -0.03);
    return g;
  }, []);
  const sw = 0.73, sh = sw * (844 / 390);
  return (
    <group {...props}>
      <mesh geometry={corpo}>
        <meshStandardMaterial color="#0b1b2b" metalness={0.5} roughness={0.35} />
      </mesh>
      {textura && (
        <mesh position={[0, 0, 0.047]}>
          <planeGeometry args={[sw, sh]} />
          <meshBasicMaterial map={textura} toneMapped={false} />
        </mesh>
      )}
      {texturaB && mistura > 0 && (
        <mesh position={[0, 0, 0.048]}>
          <planeGeometry args={[sw, sh]} />
          <meshBasicMaterial map={texturaB} toneMapped={false} transparent opacity={mistura} />
        </mesh>
      )}
      {brilho > 0 && (
        <mesh position={[0, 0, 0.049]}>
          <planeGeometry args={[sw, sh]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={brilho} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

// Pessoa low-poly: corpo, cabeça, braços e pernas que balançam ao andar
export function Pessoa({ cor = COR.azulMedio, pele = '#c68b59', cabelo = '#2b1d14', passo = 0, andando = false, bracoCelular = 0, ...props }) {
  const giro = andando ? Math.sin(passo) * 0.6 : 0;
  return (
    <group {...props}>
      {/* pernas */}
      {[-0.09, 0.09].map((x, i) => (
        <group key={x} position={[x, 0.5, 0]} rotation={[i ? giro : -giro, 0, 0]}>
          <mesh position={[0, -0.25, 0]} castShadow>
            <capsuleGeometry args={[0.065, 0.38, 4, 8]} />
            <meshStandardMaterial color="#26384d" />
          </mesh>
        </group>
      ))}
      {/* tronco */}
      <mesh position={[0, 0.82, 0]} castShadow>
        <capsuleGeometry args={[0.17, 0.32, 4, 12]} />
        <meshStandardMaterial color={cor} />
      </mesh>
      {/* braços */}
      <group position={[-0.23, 1.0, 0]} rotation={[andando ? giro : 0, 0, 0.12]}>
        <mesh position={[0, -0.2, 0]} castShadow>
          <capsuleGeometry args={[0.055, 0.3, 4, 8]} />
          <meshStandardMaterial color={cor} />
        </mesh>
      </group>
      <group position={[0.23, 1.0, 0]} rotation={[andando ? -giro : -bracoCelular * 1.3, 0, -0.12 - bracoCelular * 0.25]}>
        <mesh position={[0, -0.2, 0]} castShadow>
          <capsuleGeometry args={[0.055, 0.3, 4, 8]} />
          <meshStandardMaterial color={cor} />
        </mesh>
        {bracoCelular > 0.05 && (
          <mesh position={[0, -0.42, 0.04]} rotation={[0.3, 0, 0]}>
            <boxGeometry args={[0.1, 0.19, 0.015]} />
            <meshStandardMaterial color="#0b1b2b" emissive="#5fa8ff" emissiveIntensity={0.5 * bracoCelular} />
          </mesh>
        )}
      </group>
      {/* cabeça */}
      <mesh position={[0, 1.27, 0]} castShadow>
        <sphereGeometry args={[0.15, 20, 16]} />
        <meshStandardMaterial color={pele} />
      </mesh>
      <mesh position={[0, 1.33, -0.02]} scale={[1.02, 0.7, 1.02]}>
        <sphereGeometry args={[0.15, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={cabelo} />
      </mesh>
    </group>
  );
}

export function Arvore({ escala = 1, ...props }) {
  return (
    <group scale={escala} {...props}>
      <mesh position={[0, 0.4, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.1, 0.8, 6]} />
        <meshStandardMaterial color="#6b4a2f" />
      </mesh>
      <mesh position={[0, 1.1, 0]} castShadow>
        <icosahedronGeometry args={[0.5, 0]} />
        <meshStandardMaterial color="#3f8f5a" flatShading />
      </mesh>
    </group>
  );
}

const CORES_CASA = ['#f2d7a7', '#e9b8a2', '#cfe3f3', '#f5f0e6', '#d9e8c8', '#f3c9c9'];
export function Casa({ i = 0, largura = 1.6, altura = 1.4, fundo = 1.4, ...props }) {
  return (
    <group {...props}>
      <mesh position={[0, altura / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[largura, altura, fundo]} />
        <meshStandardMaterial color={CORES_CASA[i % CORES_CASA.length]} flatShading />
      </mesh>
      <mesh position={[0, altura + 0.06, 0]}>
        <boxGeometry args={[largura + 0.08, 0.12, fundo + 0.08]} />
        <meshStandardMaterial color="#b35a3c" />
      </mesh>
      {/* porta e janelas na frente (+z) */}
      <mesh position={[-largura * 0.22, 0.35, fundo / 2 + 0.005]}>
        <planeGeometry args={[0.3, 0.6]} />
        <meshStandardMaterial color="#6b4a2f" />
      </mesh>
      <mesh position={[largura * 0.2, altura * 0.6, fundo / 2 + 0.005]}>
        <planeGeometry args={[0.45, 0.35]} />
        <meshStandardMaterial color="#8fb8de" />
      </mesh>
    </group>
  );
}

// Buraco com lixo, no asfalto
export function Buraco(props) {
  return (
    <group {...props}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
        <circleGeometry args={[0.55, 9]} />
        <meshStandardMaterial color="#1c1a18" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.011, 0]}>
        <ringGeometry args={[0.55, 0.7, 9]} />
        <meshStandardMaterial color="#56514b" />
      </mesh>
      {/* lixo encostado no meio-fio, fora do caminho das rodas */}
      {[[-0.3, 0.75, '#2d2d2d'], [0.15, 0.8, '#3a3f2a'], [0.5, 0.72, '#d8d3c8'], [-0.05, 0.62, '#4a3b2a']].map(([x, z, c], i) => (
        <mesh key={i} position={[x, 0.1, z]} castShadow>
          <dodecahedronGeometry args={[0.13 + i * 0.02, 0]} />
          <meshStandardMaterial color={c} flatShading />
        </mesh>
      ))}
    </group>
  );
}

// ---------- Personagem da Quaternius (Universal Animation Library, CC0) ----------
// Coloque o .glb em public/modelos/personagem.glb. Sem o arquivo, o vídeo usa o boneco simples (Pessoa).

const MODELO = staticFile('modelos/personagem.glb');
let modeloPromessa = null;
function carregarModelo() {
  if (!modeloPromessa) {
    const tentar = () => new GLTFLoader().loadAsync(MODELO);
    // sem o arquivo, o loader falha e fica o boneco simples; uma segunda tentativa cobre falha passageira
    modeloPromessa = tentar().catch(() => tentar()).catch(() => null);
  }
  return modeloPromessa;
}

export function useModelo() {
  const [estado, setEstado] = useState({ pronto: false, gltf: null });
  const [espera] = useState(() => delayRender('modelo 3D do personagem'));
  useEffect(() => {
    carregarModelo().then((gltf) => {
      setEstado({ pronto: true, gltf });
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (estado.pronto) liberarDepois(espera); }, [estado.pronto, espera]);
  return estado;
}

// Nomes das animações variam entre versões do pacote: procura por partes do nome
const CLIPES = {
  andando: [/^walk/i, /walk/i, /jog/i],
  parado: [/^idle/i, /idle/i],
  celular: [/phone/i, /text/i, /interact/i, /idle/i],
  apontando: [/point/i, /interact/i, /idle/i],
};
function acharClipe(animacoes, estado) {
  for (const re of CLIPES[estado] || CLIPES.parado) {
    const c = animacoes.find((a) => re.test(a.name));
    if (c) return c;
  }
  return animacoes[0];
}

// Gira um osso para que ele (do osso até o filho) aponte para `dirMundo`, com peso 0..1
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _qo = new THREE.Quaternion();
function mirarOsso(osso, filho, dirMundo, peso) {
  if (!osso || !filho || peso <= 0) return;
  osso.updateWorldMatrix(true, true);
  osso.getWorldPosition(_a);
  filho.getWorldPosition(_b);
  const atual = _b.sub(_a).normalize();
  _q.setFromUnitVectors(atual, dirMundo.clone().normalize());
  _q.slerp(new THREE.Quaternion(), 1 - peso);
  osso.getWorldQuaternion(_qo);
  osso.parent.getWorldQuaternion(_qp);
  osso.quaternion.copy(_qp.invert().multiply(_q.multiply(_qo)));
  osso.updateWorldMatrix(false, true);
}
// Depois da animação: braço direito apontando para `alvo` (mundo) ou segurando o celular na frente do peito
function PoseBraco({ inst, apontar, alvo, celular }) {
  const { sup, ante, mao } = inst.braco;
  if (!sup || !ante || !mao) return null;
  inst.cena.updateWorldMatrix(true, true);
  if (apontar > 0) {
    const ombro = sup.getWorldPosition(new THREE.Vector3());
    const dir = new THREE.Vector3(...alvo).sub(ombro).normalize();
    mirarOsso(sup, ante, dir, apontar);
    mirarOsso(ante, mao, dir, apontar);
  } else if (celular > 0) {
    // direções no espaço do personagem (+z é a frente, -x é o lado direito dele)
    const q = inst.cena.getWorldQuaternion(new THREE.Quaternion());
    const dSup = new THREE.Vector3(-0.15, -0.85, 0.45).applyQuaternion(q);
    const dAnte = new THREE.Vector3(0.35, 0.55, 0.75).applyQuaternion(q);
    mirarOsso(sup, ante, dSup, celular);
    mirarOsso(ante, mao, dAnte, celular);
  }
  return null;
}

// "Veste" o manequim: cada vértice ganha a cor da parte do corpo do osso que mais o move
// (pele, camiseta de manga curta, calça, tênis e cabelo). Posições do modelo em pose T, Y para cima, frente em +z.
const ROUPA_PADRAO = { pele: '#c68b59', camisa: '#2f6fb3', calca: '#3b5470', sapato: '#2a2a2a', cabelo: '#2b1d14' };
function vestir(malha, roupaParcial) {
  const roupa = { ...ROUPA_PADRAO, ...roupaParcial };
  const cores = Object.fromEntries(Object.entries(roupa).map(([k, v]) => [k, new THREE.Color(v)]));
  const geo = malha.geometry.clone();
  const pos = geo.attributes.position, idx = geo.attributes.skinIndex, peso = geo.attributes.skinWeight;
  const ossos = malha.skeleton ? malha.skeleton.bones.map((b) => b.name) : [];
  const out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    let osso = '';
    if (idx && peso) {
      let melhor = -1;
      for (let k = 0; k < 4; k++) {
        const w = peso.getComponent(i, k);
        if (w > melhor) { melhor = w; osso = ossos[idx.getComponent(i, k)] || ''; }
      }
    }
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    let parte = 'camisa';
    if (/^head|neck/i.test(osso)) parte = y > 1.735 || (z < -0.015 && y > 1.62) ? 'cabelo' : 'pele';
    else if (/hand|index|middle|ring|pinky|thumb|lowerarm/i.test(osso)) parte = 'pele';
    else if (/upperarm/i.test(osso)) parte = Math.abs(x) > 0.36 ? 'pele' : 'camisa'; // manga curta
    else if (/thigh|calf/i.test(osso)) parte = 'calca';
    else if (/pelvis/i.test(osso)) parte = y > 1.02 ? 'camisa' : 'calca';
    else if (/foot|ball/i.test(osso)) parte = 'sapato';
    const c = cores[parte];
    out[i * 3] = c.r; out[i * 3 + 1] = c.g; out[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(out, 3));
  malha.geometry = geo;
  malha.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 });
}

// estado: 'andando' | 'parado' | 'celular' | 'apontando'; t: segundos dentro do estado (determinístico por quadro)
export function Personagem({ gltf, estado = 'parado', t = 0, cor = COR.azulMedio, roupa = {}, altura = 1.45, celular = 0, apontar = 0, alvo = [0, 0, 0], ...props }) {
  const inst = useMemo(() => {
    if (!gltf) return null;
    const cena = clonarComEsqueleto(gltf.scene);
    const caixa = new THREE.Box3().setFromObject(cena);
    const escala = altura / (caixa.max.y - caixa.min.y || 1);
    let mao = null;
    cena.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        vestir(o, { camisa: cor, ...roupa });
      }
      if (o.isBone && !mao && /hand.*r(ight)?$|right.*hand|hand_r|r_hand/i.test(o.name)) mao = o;
    });
    const osso = (n) => { let r = null; cena.traverse((o) => { if (!r && o.isBone && o.name === n) r = o; }); return r; };
    const braco = { sup: osso('upperarm_r'), ante: osso('lowerarm_r'), mao: osso('hand_r') };
    const fone = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.012), new THREE.MeshStandardMaterial({ color: '#0b1b2b', emissive: '#5fa8ff', emissiveIntensity: 0.6 }));
    fone.visible = false;
    if (mao) {
      mao.add(fone);
      fone.scale.setScalar(1 / escala); // o osso já está na escala do modelo
      fone.position.set(0, 0.08 / escala, 0.03 / escala);
    }
    return { cena, escala, mixer: new THREE.AnimationMixer(cena), fone, braco };
  }, [gltf, cor, roupa.pele, roupa.calca, roupa.cabelo, roupa.sapato, altura]);

  if (!inst) {
    return <Pessoa cor={cor} andando={estado === 'andando'} passo={t * 9.6} bracoCelular={celular || (estado === 'celular' ? 1 : 0)} {...props} />;
  }
  const clipe = acharClipe(gltf.animations, estado);
  inst.mixer.stopAllAction();
  if (clipe) {
    inst.mixer.clipAction(clipe).reset().play();
    inst.mixer.setTime(t % clipe.duration);
  }
  inst.fone.visible = estado === 'celular' || celular > 0.5;
  return (
    <group {...props}>
      <primitive object={inst.cena} scale={inst.escala} />
      <PoseBraco inst={inst} apontar={apontar} alvo={alvo} celular={estado === 'celular' ? 1 : celular} />
    </group>
  );
}

// ---------- Carros (Quaternius "Cars Pack", CC0, em FBX) ----------
// Coloque os .fbx em public/modelos/carros/ com os nomes carro-1.fbx, carro-2.fbx, carro-3.fbx.
// Sem os arquivos, entra o carro simples abaixo.
const CARROS = ['carro-1.fbx', 'carro-2.fbx', 'carro-3.fbx'].map((n) => staticFile(`modelos/carros/${n}`));
// Ajuste se o modelo vier virado: giro (em radianos) para a frente do carro apontar para +x
export const GIRO_CARRO = Math.PI;
const COMPRIMENTO_CARRO = 2.2;
let carrosPromessa = null;
function carregarCarros() {
  if (!carrosPromessa) {
    carrosPromessa = Promise.all(
      CARROS.map((url) =>
        new FBXLoader().loadAsync(url).catch(() => new FBXLoader().loadAsync(url)).catch(() => null)
      )
    );
  }
  return carrosPromessa;
}
export function useCarros() {
  const [lista, setLista] = useState(null);
  const [espera] = useState(() => delayRender('modelos dos carros'));
  useEffect(() => {
    carregarCarros().then(setLista);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (lista) liberarDepois(espera); }, [lista, espera]);
  return lista || [];
}

function CarroSimples({ cor }) {
  const rodas = [[0.7, 0.42], [0.7, -0.42], [-0.7, 0.42], [-0.7, -0.42]];
  return (
    <group>
      <mesh position={[0, 0.38, 0]} castShadow>
        <boxGeometry args={[2.2, 0.42, 0.95]} />
        <meshStandardMaterial color={cor} roughness={0.35} metalness={0.2} />
      </mesh>
      <mesh position={[-0.12, 0.74, 0]} castShadow>
        <boxGeometry args={[1.15, 0.36, 0.85]} />
        <meshStandardMaterial color={cor} roughness={0.35} metalness={0.2} />
      </mesh>
      {[0.44, -0.44].map((z) => (
        <mesh key={z} position={[-0.12, 0.75, z * 0.98]}>
          <boxGeometry args={[1.0, 0.26, 0.02]} />
          <meshStandardMaterial color="#2a3b4f" roughness={0.1} metalness={0.6} />
        </mesh>
      ))}
      <mesh position={[0.46, 0.75, 0]} rotation={[0, 0, -0.5]}>
        <boxGeometry args={[0.02, 0.36, 0.8]} />
        <meshStandardMaterial color="#2a3b4f" roughness={0.1} metalness={0.6} />
      </mesh>
      {[0.36, -0.36].map((z) => (
        <mesh key={z} position={[1.105, 0.42, z]}>
          <boxGeometry args={[0.02, 0.1, 0.18]} />
          <meshStandardMaterial color="#fff6cf" emissive="#fff6cf" emissiveIntensity={0.6} />
        </mesh>
      ))}
      {rodas.map(([x, z]) => (
        <mesh key={x + ',' + z} position={[x, 0.17, z]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.17, 0.17, 0.12, 14]} />
          <meshStandardMaterial color="#1b1b1b" />
        </mesh>
      ))}
    </group>
  );
}

// Carro andando no eixo x. `buraco` = [x, z, raio]: quando uma roda passa por ele, o carro afunda e balança.
export function Carro({ modelo, cor = '#d64545', x, z, sentido = 1, buraco = null }) {
  const obj = useMemo(() => {
    if (!modelo) return null;
    // FBX exportado do Blender: Z para cima e comprimento no eixo Y. Deita o carro e põe a frente no eixo x.
    const interno = modelo.clone(true);
    interno.rotation.x = -Math.PI / 2;
    const giro = new THREE.Group();
    giro.add(interno);
    giro.rotation.y = Math.PI / 2 + GIRO_CARRO;
    const c = new THREE.Group();
    c.add(giro);
    c.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      // os materiais desse pacote vêm com opacidade 0; troca por materiais opacos e foscos
      const troca = (m) => {
        const vidro = /window/i.test(m.name);
        const farol = /headlight/i.test(m.name);
        return new THREE.MeshStandardMaterial({
          color: m.color, roughness: vidro ? 0.15 : 0.55, metalness: vidro ? 0.4 : 0.1,
          emissive: farol ? new THREE.Color('#fff6cf') : new THREE.Color('#000000'), emissiveIntensity: farol ? 0.5 : 0,
        });
      };
      o.material = Array.isArray(o.material) ? o.material.map(troca) : troca(o.material);
    });
    const tam = new THREE.Box3().setFromObject(c).getSize(new THREE.Vector3());
    c.scale.setScalar(COMPRIMENTO_CARRO / Math.max(tam.x, tam.y, tam.z));
    const caixa = new THREE.Box3().setFromObject(c);
    const centro = caixa.getCenter(new THREE.Vector3());
    c.position.set(-centro.x, -caixa.min.y, -centro.z); // centraliza e apoia as rodas no chão
    return c;
  }, [modelo]);

  // solavanco: cada roda que está dentro do buraco puxa aquele canto para baixo
  let frente = 0, tras = 0;
  if (buraco) {
    const [bx, bz, r] = buraco;
    const dentro = (dx, dz) => {
      const d = Math.hypot(x + dx * sentido - bx, z + dz - bz);
      return d < r ? Math.cos((d / r) * (Math.PI / 2)) : 0;
    };
    frente = Math.max(dentro(0.7, 0.42), dentro(0.7, -0.42));
    tras = Math.max(dentro(-0.7, 0.42), dentro(-0.7, -0.42));
  }
  const queda = 0.09 * Math.max(frente, tras);
  const arfagem = 0.08 * (tras - frente);
  return (
    <group position={[x, 0.01 - queda, z]} rotation={[0, sentido > 0 ? 0 : Math.PI, arfagem * sentido]}>
      {obj ? <primitive object={obj} /> : <CarroSimples cor={cor} />}
    </group>
  );
}

// O ThreeCanvas do Remotion só redesenha quando o quadro muda. Quando um modelo termina de carregar
// no mesmo quadro, isto força um novo desenho antes de o quadro ser fotografado.
export function Redesenhar({ chave }) {
  const advance = useThree((st) => st.advance);
  useLayoutEffect(() => {
    advance(performance.now());
  }, [chave, advance]);
  return null;
}
