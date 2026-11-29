import { IconLocal } from './Icons';
import { distancia } from '../screens/Tasks';
import { foraDoLocal, metrosEntre } from '../services/location';

// Pop-up que segura a confirmação quando a pessoa não está onde o problema foi relatado.
export default function AvisoLocal({ posicao, erro, relato, rota, tentarDeNovo, abrirCamera, fechar }) {
  let titulo = 'Procurando sua localização…';
  let texto = 'Espere alguns segundos. Ao ar livre o GPS responde mais rápido.';
  let acao = null;

  if (posicao && foraDoLocal(posicao, relato)) {
    titulo = 'Parece que você não está no local';
    const longe = distancia(metrosEntre(posicao.lat, posicao.lng, relato.lat, relato.lng)).replace(' de você', '');
    texto = `Você está a cerca de ${longe} do problema. Chegue mais perto para confirmar.`;
    acao = <a className="btn btn--primary" href={rota} target="_blank" rel="noopener noreferrer">Abrir rota no mapa</a>;
  } else if (posicao) {
    titulo = 'Pronto, você está no local';
    texto = 'Agora é só tirar a foto.';
    acao = <button type="button" className="btn btn--primary" onClick={abrirCamera}>Abrir câmera</button>;
  } else if (erro) {
    titulo = erro;
    texto = 'Ligue a localização do celular e permita o acesso no navegador.';
    acao = <button type="button" className="btn btn--primary" onClick={tentarDeNovo}>Tentar de novo</button>;
  }

  return (
    <div className="popup" onClick={fechar}>
      <div className="popup__caixa" role="alertdialog" aria-modal="true" aria-labelledby="popup-titulo" aria-describedby="popup-texto" onClick={(e) => e.stopPropagation()}>
        <IconLocal width={40} height={40} />
        <h2 id="popup-titulo" className="sub">{titulo}</h2>
        <p id="popup-texto">{texto}</p>
        {acao}
        <button type="button" className="btn btn--ghost" autoFocus onClick={fechar}>Fechar</button>
      </div>
    </div>
  );
}
