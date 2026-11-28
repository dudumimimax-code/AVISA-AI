import { useCallback, useEffect, useState } from 'react';
import { ICONES_CATEGORIA, IconCheck } from './Icons';
import { CATEGORIAS } from '../config';
import { useApp } from '../state/AppContext';
import { api } from '../services/api';

// "2026-11-26" ou "2026-11-26T14:00:00" -> "26/11/2026" (sem converter fuso, para não mudar o dia)
const dataBr = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : null;
};

function ResolvidoCard({ relato }) {
  const Icone = ICONES_CATEGORIA[relato.categoria];
  const rotulo = CATEGORIAS.find((c) => c.id === relato.categoria)?.rotulo;
  const data = dataBr(relato.resolvidoEm);
  const fotos = [
    ['Antes', relato.fotoUrl],
    ['Depois', relato.fotoDepoisUrl],
  ].filter(([, url]) => url);

  return (
    <li className="task">
      <div className="task__icon task__icon--resolvido">{Icone && <Icone width={34} height={34} />}</div>
      <div className="task__info">
        <h2>{rotulo}</h2>
        <p className="meta">{relato.endereco}</p>
        <p className="selo">
          <IconCheck width={16} height={16} /> {data ? `Resolvido em ${data}` : 'Resolvido'}
        </p>
        {relato.protocolo && <p className="meta">Protocolo {relato.protocolo}</p>}
      </div>
      {fotos.length > 0 && (
        <div className="task__fotos">
          {fotos.map(([legenda, url]) => (
            <figure key={legenda}>
              <img src={url} alt={`${legenda}: ${rotulo}`} />
              <figcaption className="meta">{legenda}</figcaption>
            </figure>
          ))}
        </div>
      )}
    </li>
  );
}

export default function Resolvidos() {
  const { usuario } = useApp();
  const [lista, setLista] = useState(null);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    setErro('');
    setLista(null);
    try {
      const { lat, lng } = usuario.localizacao || {};
      setLista(await api.listarResolvidos({ lat, lng }));
    } catch (e) {
      setErro(e.message || 'Não foi possível carregar os resolvidos.');
      setLista([]);
    }
  }, [usuario]);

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
      {lista?.some((r) => r.simulado) && <p className="aviso">Exemplos de demonstração, não são dados da prefeitura.</p>}
      <ul className="tasks">
        {lista?.map((r) => (
          <ResolvidoCard key={r.id} relato={r} />
        ))}
      </ul>
    </>
  );
}
