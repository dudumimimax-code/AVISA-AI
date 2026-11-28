import { Link, Navigate, useLocation } from 'react-router-dom';
import Screen from '../components/Screen';
import LevelBadge from '../components/LevelBadge';
import { ICONES_CATEGORIA } from '../components/Icons';
import { CATEGORIAS, CONFIG } from '../config';

const MENSAGENS = {
  aguardando_confirmacao: (r) =>
    `Seu relato foi aceito. Agora vizinhos vão confirmar (${r.confirmacoes}/${r.confirmacoesNecessarias}) e só depois ele segue para a prefeitura.`,
  // Esta tela aparece logo após o envio: um relato já confirmado aqui foi aprovado pela IA, não pelos vizinhos.
  confirmado: () => 'A IA confirmou seu relato. Ele não precisa da confirmação dos vizinhos.',
  em_atendimento: () => 'A equipe responsável já está cuidando deste problema.',
  resolvido: () => 'Esse problema já foi resolvido.',
  analisando: () => 'A IA ainda está analisando. Volte em instantes.',
  rejeitado: (r) => r.motivo || 'A IA não conseguiu identificar o problema na foto. Tente fotografar mais de perto.',
};

export default function Resultado() {
  const { state } = useLocation();
  const relato = state?.relato;
  if (!relato) return <Navigate to="/relatar" replace />;

  const Icone = ICONES_CATEGORIA[relato.categoria];
  const rotulo = CATEGORIAS.find((c) => c.id === relato.categoria)?.rotulo;
  const rejeitado = relato.status === 'rejeitado';

  return (
    <Screen
      titulo={rejeitado ? 'Não deu para validar' : 'Relato enviado'}
      subtitulo={MENSAGENS[relato.status](relato)}
      rodape={
        <>
          <Link className="btn btn--primary" to="/relatar">{rejeitado ? 'Tentar de novo' : 'Fazer outro relato'}</Link>
          {!rejeitado && relato.id && <Link className="btn btn--ghost" to={`/protocolos/${relato.id}`}>Acompanhar relato</Link>}
          <Link className="btn btn--ghost" to="/tasks">Ajudar a confirmar relatos</Link>
        </>
      }
    >
      <article className="card">
        {relato.fotoUrl ? (
          <img className="card__img" src={relato.fotoUrl} alt="Foto enviada" />
        ) : (
          <div className="card__img card__img--vazio">{Icone && <Icone width={48} height={48} />}</div>
        )}
        <div className="card__body">
          <h2>{rotulo}</h2>
          {!rejeitado && <LevelBadge nivel={relato.nivel} />}
          {relato.veracidade != null && !rejeitado && (
            <p className="meta">Confiança da IA: {Math.round(relato.veracidade * 100)}%</p>
          )}
          {relato.protocolo && (
            <p className="protocolo">
              <span>Protocolo</span>
              <strong>{relato.protocolo}</strong>
            </p>
          )}
        </div>
      </article>
      {CONFIG.PONTOS_POR_RELATO > 0 && !rejeitado && <p className="ganhou">+{CONFIG.PONTOS_POR_RELATO} ponto na sua cartela</p>}
    </Screen>
  );
}
