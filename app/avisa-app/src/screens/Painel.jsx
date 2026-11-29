import { useCallback, useEffect, useState } from 'react';
import Screen from '../components/Screen';
import { CONFIG } from '../config';

// Mostra o dashboard de dados/dashboard (outro app) sem copiar o código dele para cá.
export default function Painel() {
  const url = CONFIG.DASHBOARD_URL;
  const [estado, setEstado] = useState('procurando'); // 'procurando' | 'no-ar' | 'fora'

  const procurar = useCallback(() => {
    setEstado('procurando');
    // no-cors: de outro endereço a resposta vem opaca (só sabemos que há alguém lá).
    // No mesmo endereço dá para ver o erro do repasse quando o painel está desligado.
    fetch(url, { mode: 'no-cors' })
      .then((r) => setEstado(r.ok || r.type === 'opaque' ? 'no-ar' : 'fora'))
      .catch(() => setEstado('fora'));
  }, [url]);

  useEffect(() => {
    procurar();
  }, [procurar]);

  return (
    <Screen barra="Painel de dados" classe="screen--painel" titulo="Cotia em números" subtitulo="Demonstração com dados fictícios.">
      {estado === 'procurando' && <p className="vazio">Abrindo o painel…</p>}
      {estado === 'fora' && (
        <div className="vazio" role="alert">
          <p>O painel não está disponível agora.</p>
          <p className="meta">Para a equipe: confira se dados/dashboard está instalado (npm install) e no ar em {url}.</p>
          <button type="button" className="btn btn--primary" onClick={procurar}>Tentar de novo</button>
        </div>
      )}
      {estado === 'no-ar' && (
        <>
          <a className="link" href={url} target="_blank" rel="noreferrer">Abrir em tela cheia</a>
          <iframe className="painel" src={url} title="Painel da Secretaria com dados fictícios de Cotia" />
        </>
      )}
    </Screen>
  );
}
