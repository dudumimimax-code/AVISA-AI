import { Navigate, Route, Routes } from 'react-router-dom';
import { useApp } from './state/AppContext';
import BottomNav from './components/BottomNav';
import Cadastro from './screens/Cadastro';
import Localizacao from './screens/Localizacao';
import CompletarCadastro from './screens/CompletarCadastro';
import Relato from './screens/Relato';
import Resultado from './screens/Resultado';
import Tasks from './screens/Tasks';
import Pontos from './screens/Pontos';

function Protegida({ children }) {
  const { usuario } = useApp();
  if (!usuario) return <Navigate to="/cadastro" replace />;
  if (!usuario.cpfCadastrado) return <Navigate to="/completar-cadastro" replace />;
  if (!usuario.localizacao) return <Navigate to="/localizacao" replace />;
  return children;
}

export default function App() {
  const { usuario } = useApp();
  return (
    <div className="app">
      <Routes>
        <Route path="/cadastro" element={usuario ? <Navigate to="/relatar" replace /> : <Cadastro />} />
        <Route path="/completar-cadastro" element={!usuario ? <Navigate to="/cadastro" replace /> : usuario.cpfCadastrado ? <Navigate to="/relatar" replace /> : <CompletarCadastro />} />
        <Route path="/localizacao" element={!usuario ? <Navigate to="/cadastro" replace /> : !usuario.cpfCadastrado ? <Navigate to="/completar-cadastro" replace /> : usuario.localizacao ? <Navigate to="/relatar" replace /> : <Localizacao />} />
        <Route path="/relatar" element={<Protegida><Relato /></Protegida>} />
        <Route path="/resultado" element={<Protegida><Resultado /></Protegida>} />
        <Route path="/tasks" element={<Protegida><Tasks /></Protegida>} />
        <Route path="/pontos" element={<Protegida><Pontos /></Protegida>} />
        <Route path="*" element={<Navigate to="/relatar" replace />} />
      </Routes>
      {usuario?.cpfCadastrado && usuario?.localizacao && <BottomNav />}
    </div>
  );
}
