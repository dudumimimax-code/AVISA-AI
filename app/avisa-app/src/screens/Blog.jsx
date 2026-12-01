import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Screen from '../components/Screen';
import Guia from '../components/Guia';
import Carrossel from '../components/Carrossel';
import { IconCheck, IconIA, IconJornal } from '../components/Icons';
import { api } from '../services/api';
import { dividirBlog, formatarData } from '../services/blog';

const ICONE = { noticia: IconJornal, avisa: IconCheck };

function ItemNoticia({ n }) {
  const Icone = ICONE[n.tipo] || IconJornal;
  // patrocinador: o selo vem antes da fonte e nunca some
  const meta = n.tipo === 'patrocinador'
    ? ['Patrocinado', n.fonte].filter(Boolean).join(' · ')
    : [n.fonte, formatarData(n.data, { omitirAnoAtual: true })].filter(Boolean).join(' · ');
  const corpo = (
    <>
      <span className="noticia__icone">{n.imagem ? <img src={n.imagem} alt="" loading="lazy" /> : <Icone />}</span>
      <span className="noticia__texto">
        <b>{n.titulo}</b>
        <span className="meta">{meta}</span>
      </span>
    </>
  );
  return (
    <li>
      {n.url ? (
        <a className={`noticia noticia--${n.tipo}`} href={n.url} target="_blank" rel="noopener noreferrer">
          {corpo}
          <span className="sr-only">(abre em outra aba)</span>
        </a>
      ) : (
        <div className={`noticia noticia--${n.tipo}`}>{corpo}</div>
      )}
    </li>
  );
}

// Guia da primeira visita (components/Guia.jsx)
const GUIA_BLOG = [
  { alvo: '.carrossel', titulo: 'Destaques de Cotia', texto: 'Notícias da Prefeitura e do AVISA.AÍ. Deslize para ver mais.' },
  { alvo: '.ia', titulo: 'Relatório da IA', texto: 'Onde estão os problemas e o que deve piorar no próximo mês, a partir dos relatos dos moradores.' },
  { alvo: '.noticias', titulo: 'Mais notícias', texto: 'Toque numa notícia para ler a matéria completa.' },
];

export default function Blog() {
  const [blog, setBlog] = useState(null); // { carrossel, mais, simulado }
  const [relatorio, setRelatorio] = useState(null);
  const [erro, setErro] = useState(false);

  const carregar = useCallback(() => {
    setErro(false);
    setBlog(null);
    api
      .listarBlog()
      // sem patrocinados: prometiam prêmio (decisão de 01/12/2026, só prometer o que der para entregar)
      .then((lista) => lista.filter((n) => n.tipo !== 'patrocinador'))
      .then((lista) => setBlog({ ...dividirBlog(lista), simulado: lista.some((n) => n.simulado) }))
      .catch(() => setErro(true));
    // o resumo do relatório é opcional: se falhar, a aba continua com o resto
    api.obterRelatorioIA().then(setRelatorio).catch(() => setRelatorio(null));
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  return (
    <Screen titulo="Blog" subtitulo="Notícias de Cotia.">
      <Guia id="blog" passos={GUIA_BLOG} />
      {erro && (
        <div className="erro" role="alert">
          Não deu para carregar as notícias agora.{' '}
          <button type="button" className="link" onClick={carregar}>Tentar de novo</button>
        </div>
      )}
      {!erro && !blog && <p className="vazio" role="status">Carregando…</p>}

      {blog && <Carrossel itens={blog.carrossel} />}

      {relatorio && (
        <>
          <h2 className="sub">Relatório da IA</h2>
          <section className="ia" aria-label="Resumo do relatório de IA">
            <span className="selo-ia"><IconIA />Gerado por IA</span>
            <h3>{relatorio.titulo || relatorio.chamada}</h3>
            <Link className="btn btn--primary" to="/blog/relatorio">Ver o relatório</Link>
          </section>
        </>
      )}

      {blog && blog.mais.length > 0 && (
        <>
          <h2 className="sub">Mais notícias</h2>
          <ul className="noticias">
            {blog.mais.map((n) => <ItemNoticia key={n.id} n={n} />)}
          </ul>
        </>
      )}

      {blog?.simulado && <p className="meta">Exemplo para demonstração.</p>}
    </Screen>
  );
}
