import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Screen from '../components/Screen';
import PhotoCapture from '../components/PhotoCapture';
import CategoryPicker from '../components/CategoryPicker';
import { useApp } from '../state/AppContext';
import { api } from '../services/api';

// 3 toques: (1) tirar foto  (2) escolher o tipo  (3) enviar.
export default function Relato() {
  const { usuario, atualizarPontos } = useApp();
  const nav = useNavigate();
  const [foto, setFoto] = useState(null);
  const [categoria, setCategoria] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  const pronto = foto && categoria;

  async function enviar() {
    setErro('');
    setEnviando(true);
    try {
      const relato = await api.criarRelato({
        usuarioId: usuario.id,
        foto,
        categoria,
        localizacao: usuario.localizacao,
      });
      atualizarPontos();
      nav('/resultado', { state: { relato } });
    } catch (e) {
      setErro(e.message || 'Não conseguimos enviar. Confira a conexão e tente de novo.');
      setEnviando(false);
    }
  }

  return (
    <Screen
      titulo={`Olá, ${usuario.nome.split(' ')[0]}. O que você viu?`}
      rodape={
        <>
          {erro && <p className="erro" role="alert">{erro}</p>}
          <button className="btn btn--primary" disabled={!pronto || enviando} onClick={enviar}>
            {enviando ? 'A IA está analisando a foto…' : 'Enviar relato'}
          </button>
        </>
      }
    >
      <PhotoCapture onChange={setFoto} />
      <h2 className="sub">Que tipo de problema é?</h2>
      <CategoryPicker value={categoria} onChange={setCategoria} />
    </Screen>
  );
}
