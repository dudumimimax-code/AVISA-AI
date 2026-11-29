import { Audio, Sequence, staticFile } from 'remotion';

// Efeito sonoro (public/sons/*.wav, gerados por gerar-sons.mjs) começando no quadro `de` da cena
// Efeitos um pouco abaixo da voz da narração
const FATOR = 0.8;
export function Som({ de, arquivo, volume = 0.5 }) {
  return (
    <Sequence from={Math.max(0, Math.round(de))} layout="none">
      <Audio src={staticFile(`sons/${arquivo}.wav`)} volume={volume * FATOR} />
    </Sequence>
  );
}
