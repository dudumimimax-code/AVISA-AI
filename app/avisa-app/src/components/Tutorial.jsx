import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../state/AppContext';
import { IconLocal } from './Icons';

// Boas-vindas: uma vez por aparelho, logo depois da abertura, no mesmo azul dela. Não é tutorial:
// uma frase sobre o app e o pedido de GPS (o pedido do navegador sai do toque no botão).
// Respondeu (sim ou não), vai direto para o Início em modo "gancho" (/inicio?gancho=1): o mapa aproxima
// de onde a pessoa está e os relatos perto vão pingando um a um. É o Início de verdade, sem tela no meio.
export default function Tutorial() {
  const { aberturaPronta, tutorialFeito, concluirTutorial, pedirGps, recusarGps } = useApp();
  const nav = useNavigate();
  const [buscando, setBuscando] = useState(false);

  if (!aberturaPronta || tutorialFeito) return null;

  const seguir = () => {
    concluirTutorial();
    nav('/inicio?gancho=1');
  };

  const ativarGps = async () => {
    setBuscando(true);
    try {
      await pedirGps();
    } catch {
      // negou ou sem sinal: o Início segue pelo centro de Cotia
    }
    seguir();
  };

  const semGps = () => {
    recusarGps();
    seguir();
  };

  return (
    <div className="tutorial" role="dialog" aria-modal="true" aria-label="Boas-vindas ao AVISA.AÍ">
      <div className="tutorial__topo"><span className="tutorial__marca">AVISA<b>.</b>AÍ</span></div>
      <div className="tutorial__corpo">
        <span className="tutorial__icone"><IconLocal width={44} height={44} /></span>
        <h1>Viu um problema na cidade? Avisa aí.</h1>
        <p>
          O AVISA.AÍ ajuda a Prefeitura de Cotia a encontrar problemas ambientais no município.
          Com o GPS, mostramos o que está acontecendo perto de você e onde cada problema está.
        </p>
      </div>
      <div className="tutorial__rodape">
        <button type="button" className="tutorial__btn" onClick={ativarGps} disabled={buscando}>
          {buscando ? 'Procurando você…' : 'Ativar GPS'}
        </button>
        <button type="button" className="tutorial__link" onClick={semGps} disabled={buscando}>Agora não</button>
      </div>
    </div>
  );
}
