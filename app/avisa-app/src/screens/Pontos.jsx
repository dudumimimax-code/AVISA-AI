import { Link } from 'react-router-dom';
import Screen from '../components/Screen';
import StampCard from '../components/StampCard';
import { IconCesta } from '../components/Icons';
import { useApp } from '../state/AppContext';

export default function Pontos() {
  const { pontos, usuario, sair } = useApp();
  const feitos = Math.min(pontos.total, pontos.meta);
  const faltam = pontos.meta - feitos;

  return (
    <Screen
      titulo={pontos.cestaLiberada ? 'Cesta básica liberada!' : `Faltam ${faltam} ${faltam === 1 ? 'ponto' : 'pontos'} para a cesta`}
      subtitulo={`${usuario.nome.split(' ')[0]}, você tem ${feitos} de ${pontos.meta} pontos.`}
    >
      <StampCard total={pontos.total} meta={pontos.meta} />

      {pontos.cestaLiberada && (
        <div className="card card--premio">
          <IconCesta width={40} height={40} />
          <p>Leve um documento com o seu CPF e mostre esta tela no mercado parceiro para retirar a sua cesta.</p>
        </div>
      )}

      {!pontos.cestaLiberada && (
        <div className="como">
          <h2 className="sub">Como ganhar pontos</h2>
          <p>Relate um problema ou confirme o relato de um vizinho com uma foto nova. Cada ação vale 1 ponto.</p>
          <div className="acoes">
            <Link className="btn btn--primary" to="/relatar">Relatar um problema</Link>
            <Link className="btn btn--ghost" to="/tasks">Confirmar relatos</Link>
          </div>
        </div>
      )}

      <button className="link link--sair" onClick={sair}>Sair da conta</button>
    </Screen>
  );
}
