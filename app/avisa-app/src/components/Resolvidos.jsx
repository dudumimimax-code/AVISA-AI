import { useCallback, useEffect, useState } from 'react';
import { ICONES_CATEGORIA, IconCheck, IconLocal } from './Icons';
import LevelBadge from './LevelBadge';
import { CATEGORIAS, CONFIG } from '../config';
import { useApp } from '../state/AppContext';
import { api } from '../services/api';
import { MEDIA_DIAS, resolvidosPerto } from '../services/perto';
import { LIMITES_COTIA, metros } from '../services/mapaCotia';
import { metrosEntre } from '../services/location';

// Aba Resolvidos: o mesmo cartão das Tasks, com antes e depois e o tempo do atendimento, automático
// (dias do relato ao conserto, com selo abaixo/acima da média de Cotia para a categoria). Enxuto de propósito.
// Na demonstração, os resolvidos vêm da base fictícia do painel, com fotos do banco de treino da IA.

const diasEntre = (de, ate) => (de && ate ? Math.max(1, Math.round((Date.parse(ate) - Date.parse(de)) / 86400000)) : null);

function ResolvidoCard({ relato, centro, temPosicao }) {
  const Icone = ICONES_CATEGORIA[relato.categoria];
  const rotulo = CATEGORIAS.find((c) => c.id === relato.categoria)?.rotulo || 'Relato';
  const [temFoto, setTemFoto] = useState(Boolean(relato.fotoUrl));
  const [temDepois, setTemDepois] = useState(Boolean(relato.fotoDepoisUrl));
  const distM = relato.lat != null && centro ? metrosEntre(centro.lat, centro.lng, relato.lat, relato.lng) : relato.distanciaM;
  const dias = relato.dias ?? diasEntre(relato.data, relato.resolvidoEm);
  const media = MEDIA_DIAS[relato.categoria];
  const maisRapido = dias && media ? dias <= media : null;

  return (
    <li className="tcard rcard">
      <div className="rcard__fotos">
        <figure>
          {temFoto ? <img src={relato.fotoUrl} alt={`Antes: ${rotulo}`} loading="lazy" onError={() => setTemFoto(false)} /> : <span className="tcard__semfoto">{Icone && <Icone width={44} height={44} />}</span>}
          <figcaption className="rcard__selo">Antes</figcaption>
        </figure>
        <figure className={temDepois ? '' : 'rcard__depois'}>
          {temDepois ? (
            <img src={relato.fotoDepoisUrl} alt={`Depois: ${rotulo}`} loading="lazy" onError={() => setTemDepois(false)} />
          ) : (
            <span className="rcard__ok">
              <IconCheck width={40} height={40} />
              <b>Resolvido</b>
              <small>Foto da Prefeitura após o serviço</small>
            </span>
          )}
          <figcaption className="rcard__selo rcard__selo--depois">Depois</figcaption>
          {temDepois && relato.depoisIlustrativo && <span className="rcard__ilustra">Foto ilustrativa</span>}
        </figure>
      </div>

      <div className="tcard__corpo">
        <div className="tcard__titulo">
          <h2>{rotulo}</h2>
          <LevelBadge nivel={relato.nivel} />
        </div>
        <p className="tcard__lugar">
          <IconLocal width={16} height={16} />
          <span>
            {relato.endereco || relato.bairro || 'Cotia'}
            {distM != null && <small> · {metros(distM)} {temPosicao ? 'de você' : 'do centro de Cotia'}</small>}
          </span>
        </p>

        {dias && (
          <section className="rcard__relatorio" aria-label="Relatório do atendimento">
            <div className="rcard__prazo">
              <b>{dias}</b>
              <span>{dias === 1 ? 'dia' : 'dias'}<br />até o conserto</span>
              {maisRapido != null && (
                <em className={maisRapido ? 'is-bom' : 'is-lento'}>{maisRapido ? 'Abaixo da média' : 'Acima da média'}</em>
              )}
            </div>
          </section>
        )}

        <p className="rcard__rodape">
          {relato.protocolo && <>Protocolo {relato.protocolo}</>}
          {relato.credito && <> · Antes: <a href={relato.credito.pagina} target="_blank" rel="noopener noreferrer">{relato.credito.autor}</a>, {relato.credito.licenca}</>}
          {temDepois && relato.creditoDepois && <> · Depois (ilustrativa): <a href={relato.creditoDepois.pagina} target="_blank" rel="noopener noreferrer">{relato.creditoDepois.autor}</a>, {relato.creditoDepois.licenca}</>}
        </p>
      </div>
    </li>
  );
}

export default function Resolvidos() {
  const { usuario } = useApp();
  const [lista, setLista] = useState(null);
  const [erro, setErro] = useState('');
  const loc = usuario.localizacao;
  const temPosicao = Boolean(loc?.lat) && LIMITES_COTIA.pad(0.12).contains([loc.lat, loc.lng]);
  const centro = temPosicao ? loc : CONFIG.CENTRO_COTIA;

  const carregar = useCallback(async () => {
    setErro('');
    setLista(null);
    try {
      const resposta = await api.listarResolvidos({ lat: centro.lat, lng: centro.lng });
      // demonstração: troca os 3 exemplos fixos pelos resolvidos da base do painel mais perto da pessoa (com foto)
      setLista(resposta.some((r) => r.simulado) || resposta.length === 0
        ? resolvidosPerto(centro).map((r) => ({ ...r, simulado: true }))
        : resposta);
    } catch (e) {
      setErro(e.message || 'Não foi possível carregar os resolvidos.');
      setLista([]);
    }
  }, [centro.lat, centro.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    carregar();
  }, [carregar]);

  return (
    <>
      {lista === null && <p className="vazio">Buscando problemas resolvidos…</p>}
      {erro && (
        <p className="erro" role="alert">
          {erro} <button className="link" onClick={carregar}>Tentar de novo</button>
        </p>
      )}
      {lista?.length === 0 && !erro && <p className="vazio">Nenhum problema resolvido por perto ainda.</p>}
      {lista?.some((r) => r.simulado) && <p className="aviso">Exemplos de demonstração: fotos do banco de treino da IA, não são dados da Prefeitura.</p>}
      <ul className="tasks">
        {lista?.map((r) => (
          <ResolvidoCard key={r.id} relato={r} centro={centro} temPosicao={temPosicao} />
        ))}
      </ul>
    </>
  );
}
