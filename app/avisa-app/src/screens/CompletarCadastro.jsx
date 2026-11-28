import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Screen from '../components/Screen';
import { useApp } from '../state/AppContext';
import { api } from '../services/api';
import { formatarCpf, cpfValido } from '../services/cpf';

// Quem entrou com Google ainda não informou o CPF. Todas as contas precisam dele.
export default function CompletarCadastro() {
  const { usuario, atualizarUsuario } = useApp();
  const nav = useNavigate();
  const [cpf, setCpf] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  async function enviar(e) {
    e.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      await api.definirCpf({ usuarioId: usuario.id, cpf });
      setCpf('');
      atualizarUsuario({ cpfCadastrado: true });
      nav('/relatar', { replace: true });
    } catch (err) {
      setErro(err.message || 'Não foi possível salvar o CPF.');
      setEnviando(false);
    }
  }

  return (
    <Screen
      titulo="Falta só o seu CPF"
      subtitulo="Pedimos o CPF para evitar contas duplicadas e entregar a cesta à pessoa certa. Ele fica guardado no servidor, não neste aparelho."
    >
      <form className="form" onSubmit={enviar} noValidate>
        <label className="field">
          <span>CPF</span>
          <input value={cpf} onChange={(e) => setCpf(formatarCpf(e.target.value))} inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" />
          {cpf.length === 14 && !cpfValido(cpf) && <small className="field__erro" role="alert">Esse CPF não parece correto. Confira os números.</small>}
        </label>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <button className="btn btn--primary" disabled={!cpfValido(cpf) || enviando}>
          {enviando ? 'Salvando…' : 'Concluir cadastro'}
        </button>
      </form>
    </Screen>
  );
}
