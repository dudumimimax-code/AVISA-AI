import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Screen from '../components/Screen';
import { useApp } from '../state/AppContext';
import { CONFIG } from '../config';
import { obterLocalizacao, formatarCep, cepValido } from '../services/location';

// Etapa 2 do acesso: onde a pessoa mora (CEP) ou GPS, conforme VITE_LOCATION_MODE.
export default function Localizacao() {
  const { usuario, atualizarUsuario } = useApp();
  const nav = useNavigate();
  const [cep, setCep] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  const usaCep = CONFIG.LOCATION_MODE === 'cep';
  const pronto = !usaCep || cepValido(cep);

  async function enviar(e) {
    e.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      const localizacao = await obterLocalizacao({ cep });
      atualizarUsuario({ localizacao });
      nav('/relatar', { replace: true });
    } catch (err) {
      setErro(err.message || 'Não foi possível pegar a localização.');
      setEnviando(false);
    }
  }

  return (
    <Screen
      titulo={`Quase lá${usuario.nome ? ', ' + usuario.nome.split(' ')[0] : ''}`}
      subtitulo="Precisamos saber onde você está para mostrar problemas perto de você."
    >
      <form className="form" onSubmit={enviar}>
        {usaCep && (
          <label className="field">
            <span>CEP de onde você mora</span>
            <input value={cep} onChange={(e) => setCep(formatarCep(e.target.value))} inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" />
          </label>
        )}
        {erro && <p className="erro" role="alert">{erro}</p>}
        <button className="btn btn--primary" disabled={!pronto || enviando}>
          {enviando ? 'Salvando…' : usaCep ? 'Continuar' : 'Usar minha localização'}
        </button>
      </form>
    </Screen>
  );
}
