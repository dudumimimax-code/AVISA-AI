import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Screen from '../components/Screen';
import Guia from '../components/Guia';
import Carrossel from '../components/Carrossel';
import { IconCesta, IconCheck, IconIA, IconJornal } from '../components/Icons';
import { api } from '../services/api';
import { dividirBlog, formatarData } from '../services/blog';

const ICONE = { noticia: IconJornal, patrocinador: IconCesta, avisa: IconCheck };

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
  { alvo: '.carrossel', titulo: 'O que está acontecendo em Cotia', texto: 'Os destaques da semana: notícias da Prefeitura e novidades do AVISA.AÍ. Deslize para o lado para ver mais.' },
  { alvo: '.ia', titulo: 'O relatório da IA do seu bairro', texto: 'A IA junta os relatos dos moradores e mostra onde estão os problemas, o que mais aparece e o que deve piorar no próximo mês.' },
  { alvo: '.noticias', titulo: 'Notícias que importam', texto: 'Meio ambiente, saneamento, zeladoria e saúde em Cotia. Toque numa notícia para ler a matéria completa na fonte.' },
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
      .then((lista) => setBlog({ ...dividirBlog(lista), simulado: lista.some((n) => n.simulado) }))
      .catch(() => setErro(true));
    // o resumo do relatório é opcional: se falhar, a aba continua com o resto
    api.obterRelatorioIA().then(setRelatorio).catch(() => setRelatorio(null));
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  return (
    <Screen
      hero={
        <>
          <h1>Blog</h1>
          <p>Notícias de Cotia e o relatório da IA sobre a sua cidade</p>
        </>
      }
    >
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
          <h2 className="sub">Relatório de IA</h2>
          <section className="ia" aria-label="Resumo do relatório de IA">
            <span className="selo-ia"><IconIA />Gerado por IA</span>
            <div>
              <h3>{relatorio.chamada}</h3>
              <p className="meta">Previsão para {relatorio.previsaoMes || 'o próximo mês'}</p>
            </div>
            <p><b>{relatorio.titulo}</b></p>
            {relatorio.resumo && <p>{relatorio.resumo}</p>}
            <Link className="btn btn--primary" to="/blog/relatorio">Ler o relatório completo</Link>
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

      {blog?.simulado && <p className="aviso">Notícias de exemplo, só para demonstração.</p>}
    </Screen>
  );
}
