import { NavLink } from 'react-router-dom';
import { IconCamera, IconLista, IconCesta } from './Icons';
import { useApp } from '../state/AppContext';

export default function BottomNav() {
  const { pontos } = useApp();
  const itens = [
    { to: '/relatar', rotulo: 'Relatar', Icone: IconCamera },
    { to: '/tasks', rotulo: 'Tasks', Icone: IconLista },
    { to: '/pontos', rotulo: `${Math.min(pontos.total, pontos.meta)}/${pontos.meta}`, Icone: IconCesta },
  ];
  return (
    <nav className="nav" aria-label="Navegação principal">
      {itens.map(({ to, rotulo, Icone }) => (
        <NavLink key={to} to={to} className={({ isActive }) => 'nav__item' + (isActive ? ' is-active' : '')}>
          <Icone />
          <span>{rotulo}</span>
        </NavLink>
      ))}
    </nav>
  );
}
