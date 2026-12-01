import { Link } from 'react-router-dom';
import Screen from '../components/Screen';
import Guia from '../components/Guia';
import StampCard from '../components/StampCard';
import { IconCamera, IconCesta, IconCheck, IconPessoas } from '../components/Icons';
import { CONFIG, RECOMPENSAS } from '../config';
import { useApp } from '../state/AppContext';

const NOME_CONTA = { relatos: ['relato', 'relatos'], confirmacoes: ['confirmação', 'confirmações'] };

// Pontos: (1) como ganhar, (2) a recompensa, (3) recompensas dos parceiros.
// Sem citar prêmio específico (cesta básica saiu em 01/12/2026): só se promete o que se pode entregar.
// Guia da primeira visita (components/Guia.jsx). Sem prometer prêmio específico.
const GUIA_PONTOS = [
  { alvo: '.ganhar', titulo: 'Duas formas de ganhar pontos', texto: 'Relate um problema que você viu na rua ou confirme o relato de um vizinho indo até o local. Cada um vale 1 ponto quando é aceito.' },
  { alvo: '.stamps', titulo: 'Sua cartela', texto: 'Cada ponto vira um carimbo. Os pontos mostram quanto você já ajudou Cotia e fazem você subir de nível de fiscal.' },
];

export default function Pontos() {
  const { pontos } = useApp();
  const feitos = Math.min(pontos.total, pontos.meta);
  const faltam = pontos.meta - feitos;

  return (
    <Screen titulo="Seus pontos" subtitulo="Cada ajuda à cidade vira ponto. Junte pontos e suba de nível de fiscal.">
      <Guia id="pontos" passos={GUIA_PONTOS} />
      <h2 className="sub">Como ganhar pontos</h2>
      <ul className="ganhar">
        <li>
          <span className="ganhar__icone"><IconCamera /></span>
          <span><b>Relate um problema</b> Tire de 3 a 5 fotos no local. Relato aceito pela IA vale +{CONFIG.PONTOS_POR_RELATO}.</span>
        </li>
        <li>
          <span className="ganhar__icone"><IconPessoas /></span>
          <span><b>Confirme o relato de um vizinho</b> Vá até o local e tire uma foto nova. Vale +{CONFIG.PONTOS_POR_CONFIRMACAO}.</span>
        </li>
      </ul>
      <div className="acoes">
        <Link className="btn btn--primary" to="/relatar">Relatar um problema</Link>
        <Link className="btn btn--ghost" to="/tasks">Confirmar relatos</Link>
      </div>

      <h2 className="sub">{pontos.cestaLiberada ? 'Recompensa liberada!' : `Faltam ${faltam} ${faltam === 1 ? 'ponto' : 'pontos'} para a recompensa`}</h2>
      <StampCard total={pontos.total} meta={pontos.meta} />
      {pontos.cestaLiberada && (
        <div className="card card--premio">
          <IconCesta width={40} height={40} />
          <p>Você completou a cartela! Em breve, as recompensas serão anunciadas aqui.</p>
        </div>
      )}

      <h2 className="sub">Mais recompensas</h2>
      <ul className="recompensas">
        {RECOMPENSAS.map((r) => {
          const tem = Math.min(pontos[r.conta] || 0, r.meta);
          const falta = r.meta - tem;
          const [um, varios] = NOME_CONTA[r.conta];
          return (
            <li key={r.id} className={'recompensa' + (falta === 0 ? ' is-ok' : '')}>
              <div className="recompensa__topo">
                <span className="patro__rotulo">Patrocinado · {r.parceiro}</span>
                {falta === 0 && <span className="recompensa__ok"><IconCheck width={16} height={16} /> Liberado</span>}
              </div>
              <b>{r.premio}</b>
              <span className="meta">
                {falta === 0
                  ? 'Mostre esta tela no parceiro.'
                  : `Faça ${r.meta} ${varios}. ${falta === 1 ? 'Falta' : 'Faltam'} ${falta} ${falta === 1 ? um : varios}.`}
              </span>
              <div className="recompensa__barra" role="img" aria-label={`${tem} de ${r.meta} ${varios}`}>
                <i style={{ width: `${(tem / r.meta) * 100}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="meta">Parceiros de exemplo para a demonstração.</p>
    </Screen>
  );
}
