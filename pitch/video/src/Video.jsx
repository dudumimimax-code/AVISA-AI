import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { entre } from './comum';
import Rua from './cenas/Rua';
import Relato from './cenas/Relato';
import Vizinhos from './cenas/Vizinhos';
import Painel from './cenas/Painel';
import Final from './cenas/Final';

const FPS = 30;
// [início em s, duração em s, cena]. Mesmos tempos do roteiro em narracao.md
export const CENAS = [
  [0, 9, Rua],
  [9, 18, Relato],
  [27, 12, Vizinhos],
  [39, 9, Painel],
  [48, 12, Final],
];
export const DURACAO = 60 * FPS;

// Corte com fade curto entre cenas
function ComFade({ children, duracao }) {
  const f = useCurrentFrame();
  const op = Math.min(entre(f, [0, 8], [0, 1]), entre(f, [duracao - 6, duracao], [1, 0.0001]));
  return <AbsoluteFill style={{ opacity: op }}>{children}</AbsoluteFill>;
}

// narracao: false gera a versão sem voz (só efeitos)
export function AvisaVideo({ narracao = true }) {
  return (
    <AbsoluteFill style={{ background: '#042c53' }}>
      {CENAS.map(([ini, dur, Cena], i) => (
        <Sequence key={i} from={Math.round(ini * FPS)} durationInFrames={Math.round(dur * FPS)} premountFor={30}>
          <ComFade duracao={Math.round(dur * FPS)}>
            <Cena />
          </ComFade>
        </Sequence>
      ))}
      {narracao && NARRACAO.map(([noVideo, de, ate]) => (
        <Sequence key={de} from={Math.round(noVideo * FPS)} layout="none">
          <Audio src={staticFile('narracao/narracao-completa.mp3')} trimBefore={Math.round(de * FPS)} trimAfter={Math.round(ate * FPS)} volume={1} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
}

// Narração do ElevenLabs (public/narracao/narracao-completa.mp3, 49,5 s), tocada em trechos:
// [segundo em que entra no vídeo, início no arquivo, fim no arquivo]. Os cortes caem nas pausas entre as frases.
const NARRACAO = [
  [1.5, 0.0, 7.2], //   Cotia tem 300 mil moradores... Quem vê primeiro? Quem mora ali.
  [9.3, 7.25, 14.8], // Com o Avisa Aí, ele escolhe... O GPS do celular marca o lugar.
  [17.6, 14.85, 22.6], // Em segundos, a inteligência artificial confere tudo...
  [27.4, 22.7, 31.55], // Ficou em dúvida? ... radar no Waze.
  [39.4, 31.6, 39.95], // A secretaria ganha um painel... O fiscal vai direto ao ponto.
  [48.4, 40.0, 45.6], //  E quem mora ganha um blog... brindes do comércio local.
  [54.45, 45.65, 49.48], // Cotia já tem trezentos mil fiscais. Falta o app.
];
