import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useApp } from './state/AppContext';
import BottomNav from './components/BottomNav';
import Cadastro from './screens/Cadastro';
import Localizacao from './screens/Localizacao';
import CompletarCadastro from './screens/CompletarCadastro';
import Relato from './screens/Relato';
import Resultado from './screens/Resultado';
import Tasks from './screens/Tasks';
import Pontos from './screens/Pontos';
import Inicio from './screens/Inicio';
import Painel from './screens/Painel';
import Protocolos from './screens/Protocolos';
import Protocolo from './screens/Protocolo';
import Blog from './screens/Blog';
import RelatorioIA from './screens/RelatorioIA';

function Protegida({ children }) {
  const { usuario } = useApp();
  if (!usuario) return <Navigate to="/cadastro" replace />;
  if (!usuario.cpfCadastrado) return <Navigate to="/completar-cadastro" replace />;
  if (!usuario.localizacao) return <Navigate to="/localizacao" replace />;
  return children;
}

export default function App() {
  const { usuario } = useApp();
  const { pathname } = useLocation();
  return (
    <div className={'app' + (pathname === '/painel' ? ' app--largo' : '')}>
      <Routes>
        <Route path="/cadastro" element={usuario ? <Navigate to="/inicio" replace /> : <Cadastro />} />
        <Route path="/completar-cadastro" element={!usuario ? <Navigate to="/cadastro" replace /> : usuario.cpfCadastrado ? <Navigate to="/inicio" replace /> : <CompletarCadastro />} />
        <Route path="/localizacao" element={!usuario ? <Navigate to="/cadastro" replace /> : !usuario.cpfCadastrado ? <Navigate to="/completar-cadastro" replace /> : usuario.localizacao ? <Navigate to="/inicio" replace /> : <Localizacao />} />
        <Route path="/inicio" element={<Protegida><Inicio /></Protegida>} />
        <Route path="/painel" element={<Protegida><Painel /></Protegida>} />
        <Route path="/protocolos" element={<Protegida><Protocolos /></Protegida>} />
        <Route path="/protocolos/:id" element={<Protegida><Protocolo /></Protegida>} />
        <Route path="/relatar" element={<Protegida><Relato /></Protegida>} />
        <Route path="/resultado" element={<Protegida><Resultado /></Protegida>} />
        <Route path="/tasks" element={<Protegida><Tasks /></Protegida>} />
        <Route path="/blog" element={<Protegida><Blog /></Protegida>} />
        <Route path="/blog/relatorio" element={<Protegida><RelatorioIA /></Protegida>} />
        <Route path="/pontos" element={<Protegida><Pontos /></Protegida>} />
        <Route path="*" element={<Navigate to="/inicio" replace />} />
      </Routes>
      {usuario?.cpfCadastrado && usuario?.localizacao && <BottomNav />}
    </div>
  );
}
