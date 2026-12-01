import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import BottomNav from './components/BottomNav';
import Abertura from './components/Abertura';
import Tutorial from './components/Tutorial';
import Relato from './screens/Relato';
import Resultado from './screens/Resultado';
import Tasks from './screens/Tasks';
import TaskDetalhe from './screens/TaskDetalhe';
import RelatoDetalhe from './screens/RelatoDetalhe';
import Pontos from './screens/Pontos';
import Inicio from './screens/Inicio';
import Servicos from './screens/Servicos';
import Painel from './screens/Painel';
import Protocolos from './screens/Protocolos';
import Protocolo from './screens/Protocolo';
import Blog from './screens/Blog';
import RelatorioIA from './screens/RelatorioIA';

// Sem login: o app abre direto no Início (AppContext cria um usuário anônimo por aparelho).
const Protegida = ({ children }) => children;

export default function App() {
  const { pathname } = useLocation();
  return (
    <div className={'app' + (pathname === '/painel' ? ' app--largo' : '')}>
      <Routes>
        <Route path="/inicio" element={<Protegida><Inicio /></Protegida>} />
        <Route path="/servicos" element={<Protegida><Servicos /></Protegida>} />
        <Route path="/painel" element={<Protegida><Painel /></Protegida>} />
        <Route path="/protocolos" element={<Protegida><Protocolos /></Protegida>} />
        <Route path="/protocolos/:id" element={<Protegida><Protocolo /></Protegida>} />
        <Route path="/relatar" element={<Protegida><Relato /></Protegida>} />
        <Route path="/resultado" element={<Protegida><Resultado /></Protegida>} />
        <Route path="/tasks" element={<Protegida><Tasks /></Protegida>} />
        <Route path="/tasks/:id" element={<Protegida><TaskDetalhe /></Protegida>} />
        <Route path="/relato/:id" element={<Protegida><RelatoDetalhe /></Protegida>} />
        <Route path="/blog" element={<Protegida><Blog /></Protegida>} />
        <Route path="/blog/relatorio" element={<Protegida><RelatorioIA /></Protegida>} />
        <Route path="/pontos" element={<Protegida><Pontos /></Protegida>} />
        <Route path="*" element={<Navigate to="/inicio" replace />} />
      </Routes>
      <BottomNav />
      <Tutorial />
      <Abertura />
    </div>
  );
}
