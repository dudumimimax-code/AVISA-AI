import { Link } from 'react-router-dom';
import Screen from '../components/Screen';
import Guia from '../components/Guia';
import ProgressoPontos, { NIVEIS } from '../components/ProgressoPontos';
import { IconCamera, IconCheck, IconEstrela, IconPessoas } from '../components/Icons';
import { CONFIG } from '../config';
import { useApp } from '../state/AppContext';

// Pontos, com a mesma identidade do Início e do Relatar: o cartão azul de progresso no topo, dois quadrados
// para ganhar pontos (como as categorias do Relatar) e a escada de níveis de fiscal. Pouco texto.
// Não promete prêmio (decisão do Carlos, 01/12/2026): recompensas ficam como "em breve" até haver parceiro real.
const GUIA_PONTOS = [
  { alvo: '.progresso', titulo: 'Seus pontos e seu nível', texto: 'Cada ajuda à cidade vira ponto. A cada 5 pontos, você sobe um nível de fiscal.' },
  { alvo: '.ganhos', titulo: 'Duas formas de ganhar', texto: 'Relate um problema que você viu ou confirme o relato de um vizinho no local. Cada um vale 1 ponto.' },
];

const GANHOS = [
  { to: '/relatar', Icone: IconCamera, rotulo: 'Relatar um problema', pontos: CONFIG.PONTOS_POR_RELATO, cor: '#0f6e56' },
  { to: '/tasks', Icone: IconPessoas, rotulo: 'Confirmar um vizinho', pontos: CONFIG.PONTOS_POR_CONFIRMACAO, cor: '#185fa5' },
];

export default function Pontos() {
  const { pontos } = useApp();
  const porNivel = pontos.meta || 5;
  const nivelAtual = Math.min(Math.floor((pontos.total || 0) / porNivel), NIVEIS.length - 1);

  return (
    <Screen titulo="Seus pontos" subtitulo="Cada ajuda à cidade vira ponto.">
      <Guia id="pontos" passos={GUIA_PONTOS} />
      <ProgressoPontos pontos={pontos} link={false} />

      <h2 className="sub">Ganhe pontos</h2>
      <div className="ganhos">
        {GANHOS.map(({ to, Icone, rotulo, pontos: vale, cor }) => (
          <Link key={to} className="cat ganho" to={to} style={{ '--cor': cor }}>
            <span className="cat__icone"><Icone width={34} height={34} /></span>
            <span className="cat__nome">{rotulo}</span>
            <span className="ganho__mais">+{vale}</span>
          </Link>
        ))}
      </div>

      <h2 className="sub">Níveis de fiscal</h2>
      <ol className="niveis">
        {NIVEIS.map((nome, i) => {
          const estado = i < nivelAtual ? 'is-feito' : i === nivelAtual ? 'is-atual' : '';
          return (
            <li key={nome} className={estado}>
              <span className="niveis__marca">{i < nivelAtual ? <IconCheck width={16} height={16} /> : i === nivelAtual ? <IconEstrela width={16} height={16} /> : i + 1}</span>
              <b>{nome}</b>
              <small>{i === 0 ? 'Começo' : `${i * porNivel} pontos`}</small>
            </li>
          );
        })}
      </ol>

      <div className="em-breve">
        <b>Recompensas</b>
        <span>Em breve, parceiros de Cotia.</span>
      </div>
    </Screen>
  );
}
