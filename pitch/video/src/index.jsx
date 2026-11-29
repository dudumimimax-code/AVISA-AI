import { Composition, registerRoot } from 'remotion';
import { AvisaVideo, DURACAO } from './Video';

function Root() {
  return (
    <Composition
      id="AvisaApp"
      component={AvisaVideo}
      durationInFrames={DURACAO}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{ narracao: true }}
    />
  );
}

registerRoot(Root);
