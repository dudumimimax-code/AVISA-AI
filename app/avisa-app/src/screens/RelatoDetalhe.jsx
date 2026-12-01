import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import Screen from '../components/Screen';
import { IconCamera, IconLocal } from '../components/Icons';
import { useApp } from '../state/AppContext';
import { CONFIG } from '../config';
import { EXEMPLOS, SITUACAO } from '../services/perto';
import { metrosEntre } from '../services/location';
import { LIMITES_COTIA, NIVEL, ROTULO, metros, rotaAte } from '../services/mapaCotia';

// Detalhe de um relato de exemplo (aberto pelo "Ver detalhes" do balão ou pela lista do Início).
// Os relatos reais não passam por aqui: abrem a task (/tasks/:id), onde dá para confirmar com foto.
const ETAPAS = [
  ['Relatado', () => true],
  ['Validado', (s) => s !== 'aguardando'],
  ['Prefeitura atendendo', (s) => s === 'em_atendimento'],
  ['Resolvido', () => false],
];

const dataBr = (iso) => (iso ? new Date(`${iso}T12:00:00Z`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }) : null);

export default function RelatoDetalhe() {
  const { id } = useParams();
  const nav = useNavigate();
  const { usuario } = useApp();
  const r = EXEMPLOS.find((x) => x.id === id);
  if (!r) return <Navigate to={`/tasks/${encodeURIComponent(id)}`} replace />;

  const loc = usuario.localizacao;
  const temPosicao = Boolean(loc?.lat) && LIMITES_COTIA.pad(0.12).contains([loc.lat, loc.lng]);
  const centro = temPosicao ? loc : CONFIG.CENTRO_COTIA;
  const distancia = metrosEntre(centro.lat, centro.lng, r.lat, r.lng);
  const voltar = () => (window.history.length > 1 ? nav(-1) : nav('/inicio'));

  return (
    <Screen
      classe="detalhe"
      barra="Relato"
      voltar={voltar}
      titulo={`${ROTULO[r.categoria] || 'Relato'} · nível ${NIVEL[r.nivel] || ''}`}
      subtitulo={`${r.bairro} · ${metros(distancia)} ${temPosicao ? 'de você' : 'do centro de Cotia'}`}
    >
      {r.fotoUrl && (
        <figure className="detalhe__foto">
          <img src={r.fotoUrl} alt={`Foto de exemplo: ${ROTULO[r.categoria] || 'relato'}`} />
          {r.credito && (
            <figcaption>
              Foto de exemplo: <a href={r.credito.pagina} target="_blank" rel="noopener noreferrer">{r.credito.autor}</a>, {r.credito.licenca}
            </figcaption>
          )}
        </figure>
      )}

      <p className="detalhe__situacao"><b>{SITUACAO[r.status]}</b></p>
      <ol className="detalhe__etapas" aria-label="Andamento do relato">
        {ETAPAS.map(([nome, feito]) => (
          <li key={nome} className={feito(r.status) ? 'is-feito' : ''}>{nome}</li>
        ))}
      </ol>

      <dl className="detalhe__dados">
        {r.data && (<><dt>Relatado em</dt><dd>{dataBr(r.data)}</dd></>)}
        {r.status !== 'aguardando' && r.validadoPor && (
          <><dt>Validado por</dt><dd>{r.validadoPor === 'vizinhos' ? `Vizinhos (${r.confirmacoes} confirmações)` : 'IA, pela foto'}</dd></>
        )}
        <dt>Protocolo</dt><dd>{r.protocolo || r.id}</dd>
      </dl>

      <a className="btn btn--primary" href={rotaAte(r)} target="_blank" rel="noopener noreferrer">
        <IconLocal width={22} height={22} /> Ver rota até aqui
      </a>
      <Link className="btn btn--ghost" to="/relatar">
        <IconCamera width={22} height={22} /> Relatar outro problema
      </Link>
      <p className="meta">Relato de exemplo (dados fictícios do protótipo). A rota abre no Google Maps, a pé, a partir de onde você estiver.</p>
    </Screen>
  );
}
