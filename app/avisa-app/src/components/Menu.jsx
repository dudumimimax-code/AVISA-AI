import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { IconCheck, IconDocumento, IconGrafico, IconJornal, IconLista, IconLocal, IconTelefone } from './Icons';

// Menu hambúrguer da barra do topo: o que não cabe na barra de baixo.
// "Meus serviços" é o antigo Início (cartela, busca e atalhos).
const ITENS = [
  { to: '/inicio?gancho=1', rotulo: 'Relatos perto de mim', Icone: IconLocal }, // repete o gancho das boas-vindas
  { to: '/servicos', rotulo: 'Meus serviços', Icone: IconLista },
  { to: '/protocolos', rotulo: 'Meus protocolos', Icone: IconDocumento },
  { to: '/tasks?aba=resolvidos', rotulo: 'Resolvidos', Icone: IconCheck },
  { to: '/blog', rotulo: 'Blog e relatório da IA', Icone: IconJornal },
  { to: '/painel', rotulo: 'Painel de dados', Icone: IconGrafico },
  { href: 'tel:193', rotulo: 'Fogo agora? Ligue 193', Icone: IconTelefone },
];

export default function Menu() {
  const [aberto, setAberto] = useState(false);
  const { pathname, search } = useLocation();

  useEffect(() => setAberto(false), [pathname, search]); // trocou de tela: fecha
  useEffect(() => {
    if (!aberto) return undefined;
    const fechar = (e) => e.key === 'Escape' && setAberto(false);
    window.addEventListener('keydown', fechar);
    return () => window.removeEventListener('keydown', fechar);
  }, [aberto]);

  return (
    <>
      <button type="button" className="barra__menu" aria-label="Abrir menu" aria-expanded={aberto} onClick={() => setAberto(true)}>
        <span /><span /><span />
      </button>
      {/* no body: a barra do topo é sticky e prenderia o menu abaixo da barra de baixo */}
      {aberto && createPortal(
        <div className="menu" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" className="menu__fundo" aria-label="Fechar menu" onClick={() => setAberto(false)} />
          <nav className="menu__painel">
            <div className="menu__topo">
              <span>AVISA<b>.</b>AÍ</span>
              <button type="button" className="menu__fechar" aria-label="Fechar menu" onClick={() => setAberto(false)}>×</button>
            </div>
            <ul>
              {ITENS.map(({ to, href, rotulo, Icone }) => (
                <li key={rotulo}>
                  {href ? (
                    <a href={href}><Icone width={22} height={22} />{rotulo}</a>
                  ) : (
                    <Link to={to}><Icone width={22} height={22} />{rotulo}</Link>
                  )}
                </li>
              ))}
            </ul>
            <p className="menu__rodape">O aplicativo dos 300 mil fiscais de Cotia.</p>
          </nav>
        </div>,
        document.body
      )}
    </>
  );
}
