import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../state/AppContext';
import { CONFIG } from '../config';
import { RAIO_PERTO_M, ordenarPorDistancia } from '../services/perto';
import { IconCesta, IconLocal } from './Icons';

// Boas-vindas: uma vez por aparelho, logo depois da abertura, no mesmo azul dela. Não é tutorial:
// 1. uma frase sobre o app, que já pede o GPS (o pedido do navegador sai do toque no botão)
// 2. o gancho: quantos relatos há perto da pessoa e o que ela ganha ajudando. Daí vai para o mapa.
export default function Tutorial() {
  const { usuario, aberturaPronta, tutorialFeito, concluirTutorial, pedirGps, recusarGps } = useApp();
  const nav = useNavigate();
  const [gpsEstado, setGpsEstado] = useState('parado'); // parado | buscando | ok | sem

  if (!aberturaPronta || tutorialFeito) return null;

  const terminar = () => {
    concluirTutorial();
    nav('/inicio');
  };

  const ativarGps = async () => {
    setGpsEstado('buscando');
    try {
      await pedirGps();
      setGpsEstado('ok');
    } catch {
      setGpsEstado('sem');
    }
  };

  const semGps = () => {
    recusarGps();
    setGpsEstado('sem');
  };

  const respondeu = gpsEstado === 'ok' || gpsEstado === 'sem';
  const centro = usuario.localizacao?.lat ? usuario.localizacao : CONFIG.CENTRO_COTIA;
  const perto = ordenarPorDistancia(centro).filter((r) => r.distancia <= RAIO_PERTO_M);
  const precisam = perto.filter((r) => r.status === 'aguardando').length;

  return (
    <div className="tutorial" role="dialog" aria-modal="true" aria-label="Boas-vindas ao AVISA.AÍ">
      <div className="tutorial__topo">
        <span className="tutorial__marca">AVISA<b>.</b>AÍ</span>
      </div>

      {!respondeu ? (
        <>
          <div className="tutorial__corpo" key="gps">
            <span className="tutorial__icone"><IconLocal width={44} height={44} /></span>
            <h1>Viu um problema na cidade? Avisa aí.</h1>
            <p>
              O AVISA.AÍ ajuda a Prefeitura de Cotia a encontrar problemas ambientais no município.
              Com o GPS, mostramos o que está acontecendo perto de você e onde cada problema está.
            </p>
          </div>
          <div className="tutorial__rodape">
            <button type="button" className="tutorial__btn" onClick={ativarGps} disabled={gpsEstado === 'buscando'}>
              {gpsEstado === 'buscando' ? 'Procurando você…' : 'Ativar GPS'}
            </button>
            <button type="button" className="tutorial__link" onClick={semGps} disabled={gpsEstado === 'buscando'}>
              Agora não
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="tutorial__corpo" key="perto">
            {gpsEstado === 'ok' && perto.length ? (
              <>
                <span className="tutorial__numero">{perto.length}</span>
                <h1>{perto.length === 1 ? 'relato aberto' : 'relatos abertos'} a até 2 km de você</h1>
                <p>
                  {precisam
                    ? `${precisam} ${precisam === 1 ? 'deles precisa' : 'deles precisam'} de vizinhos para confirmar. Você pode ser um deles.`
                    : 'Veja no mapa o que já foi avisado e o que a prefeitura está resolvendo.'}
                </p>
              </>
            ) : (
              <>
                <span className="tutorial__icone"><IconLocal width={44} height={44} /></span>
                <h1>Cotia inteira já está de olho</h1>
                <p>Sem GPS, mostramos os relatos a partir do centro de Cotia. Você pode ativar quando for relatar.</p>
              </>
            )}
            <p className="tutorial__premio">
              <IconCesta width={26} height={26} />
              <span><b>Cada relato aceito vale 1 ponto.</b> Com {CONFIG.PONTOS_META} pontos, você ganha uma cesta básica.</span>
            </p>
          </div>
          <div className="tutorial__rodape">
            <button type="button" className="tutorial__btn" onClick={terminar}>Ver o que está perto de mim</button>
          </div>
        </>
      )}
    </div>
  );
}
