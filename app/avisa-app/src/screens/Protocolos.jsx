import { Link, useNavigate } from 'react-router-dom';
import Screen from '../components/Screen';
import { ICONES_CATEGORIA, IconDocumento, IconSeta } from '../components/Icons';
import { CATEGORIAS } from '../config';
import { useApp } from '../state/AppContext';
import { listarProtocolos } from '../services/protocolos';

export default function Protocolos() {
  const { usuario } = useApp();
  const nav = useNavigate();
  const lista = listarProtocolos(usuario.id);

  return (
    <Screen barra="Meus protocolos" voltar={() => nav('/inicio')} titulo="Relatos que você enviou" subtitulo="Ficam salvos neste aparelho.">
      {lista.length === 0 && (
        <div className="vazio">
          <p>Você ainda não enviou nenhum relato por este aparelho.</p>
          <Link className="btn btn--primary" to="/relatar">Relatar um problema</Link>
        </div>
      )}
      <ul className="servicos">
        {lista.map((p) => {
          const Icone = ICONES_CATEGORIA[p.categoria] || IconDocumento;
          return (
            <li key={p.id}>
              <Link className="servico" to={`/protocolos/${p.id}`}>
                <Icone width={24} height={24} />
                <span>
                  {CATEGORIAS.find((c) => c.id === p.categoria)?.rotulo || 'Relato'}
                  <br />
                  <small className="meta">{p.protocolo || 'Sem número de protocolo ainda'}</small>
                </span>
                <IconSeta width={18} height={18} />
              </Link>
            </li>
          );
        })}
      </ul>
    </Screen>
  );
}
