import { Navigate, useNavigate, useParams } from 'react-router-dom';
import Screen from '../components/Screen';
import { CATEGORIAS, NIVEIS } from '../config';
import { useApp } from '../state/AppContext';
import { listarProtocolos } from '../services/protocolos';

const SINAL = { feita: '✓', atual: '…', pendente: '' };
const quando = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

// Monta a linha do tempo só com o que o app realmente sabe sobre o relato.
function etapas(p) {
  const confirmado = ['confirmado', 'em_atendimento', 'resolvido'].includes(p.status);
  const resolvido = p.status === 'resolvido';
  const analisado = p.nivel != null;
  return [
    ['feita', 'Relato enviado', quando(p.criadoEm)],
    analisado
      ? ['feita', 'Foto analisada', `Gravidade ${NIVEIS[p.nivel].rotulo.replace('Nível ', '')}, ${NIVEIS[p.nivel].descricao}`]
      : ['pendente', 'Análise da foto', 'Gravidade ainda não avaliada'],
    confirmado
      ? ['feita', 'Relato confirmado', 'Validado']
      : ['atual', 'Confirmação dos vizinhos', `${p.confirmacoes} de ${p.confirmacoesNecessarias} confirmações`],
    resolvido
      ? ['feita', 'Atendimento', 'Concluído']
      : confirmado
        ? ['atual', 'Atendimento', p.status === 'em_atendimento' ? 'Equipe trabalhando' : 'Aguardando equipe']
        : ['pendente', 'Atendimento', 'Pendente'],
    resolvido ? ['feita', 'Resolvido', 'Problema consertado'] : ['pendente', 'Resolvido', 'Pendente'],
  ];
}

export default function Protocolo() {
  const { id } = useParams();
  const { usuario } = useApp();
  const nav = useNavigate();
  const p = listarProtocolos(usuario.id).find((x) => x.id === id);
  if (!p) return <Navigate to="/protocolos" replace />;

  return (
    <Screen
      barra="Protocolo"
      voltar={() => nav('/protocolos')}
      hero={
        <>
          <p>{CATEGORIAS.find((c) => c.id === p.categoria)?.rotulo || 'Relato'}</p>
          <h1 className="hero__destaque">{p.protocolo || 'Sem número ainda'}</h1>
          {p.endereco && <p>{p.endereco}</p>}
        </>
      }
    >
      <ol className="linha">
        {etapas(p).map(([estado, titulo, detalhe]) => (
          <li key={titulo} className={`is-${estado}`}>
            <i aria-hidden="true">{SINAL[estado]}</i>
            <div>
              <b>{titulo}</b>
              {detalhe}
            </div>
          </li>
        ))}
      </ol>
      <p className="aviso">Situação registrada no momento do envio. A atualização automática depende do servidor, que ainda não existe.</p>
    </Screen>
  );
}
