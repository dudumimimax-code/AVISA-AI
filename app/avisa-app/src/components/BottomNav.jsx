import { NavLink } from 'react-router-dom';
import { IconCamera, IconCasa, IconPessoas, IconEstrela, IconGrafico, IconJornal } from './Icons';

const ITENS = [
  { to: '/inicio', rotulo: 'Início', Icone: IconCasa },
  { to: '/blog', rotulo: 'Blog', Icone: IconJornal },
  { to: '/relatar', rotulo: 'Relatar', Icone: IconCamera, destaque: true },
  { to: '/tasks', rotulo: 'Tasks', Icone: IconPessoas },
  { to: '/pontos', rotulo: 'Pontos', Icone: IconEstrela },
  { to: '/painel', rotulo: 'Painel', Icone: IconGrafico },
];

export default function BottomNav() {
  return (
    <nav className="nav" aria-label="Navegação principal">
      {ITENS.map(({ to, rotulo, Icone, destaque }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) => 'nav__item' + (destaque ? ' nav__item--destaque' : '') + (isActive ? ' is-active' : '')}
        >
          <Icone />
          <span>{rotulo}</span>
        </NavLink>
      ))}
    </nav>
  );
}
