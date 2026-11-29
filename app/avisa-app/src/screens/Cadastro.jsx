import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Screen from '../components/Screen';
import { useApp } from '../state/AppContext';
import { formatarCpf, cpfValido } from '../services/cpf';
import { CONFIG } from '../config';

// Acesso só com o CPF. O gov.br (nome e CPF conferidos pelo governo) é a próxima fase: VITE_GOVBR_REAL liga o botão.
// Sem e-mail e sem senha. O nome só é pedido para um CPF que ainda não tem conta.
export default function Cadastro() {
  const { entrarComGovBr, entrarComCpf } = useApp();
  const nav = useNavigate();
  const [cpf, setCpf] = useState('');
  const [nome, setNome] = useState('');
  const [pedirNome, setPedirNome] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  async function executar(acao) {
    setErro('');
    setEnviando(true);
    try {
      await acao();
      nav('/inicio', { replace: true });
    } catch (e) {
      // CPF sem conta: em vez de erro, pede o nome no mesmo lugar
      if (e.status === 422 && /nome/i.test(e.message) && !pedirNome) setPedirNome(true);
      else setErro(e.message || 'Não foi possível entrar. Tente de novo.');
      setEnviando(false);
    }
  }

  function enviarCpf(e) {
    e.preventDefault();
    executar(() => entrarComCpf({ cpf, nome: nome.trim() }));
  }

  const pronto = cpfValido(cpf) && (!pedirNome || nome.trim().length >= 2);

  return (
    <Screen titulo="Entre para avisar" subtitulo="Cada conta é de uma pessoa real. Assim os relatos chegam à prefeitura com credibilidade.">
      <form className="form" onSubmit={enviarCpf} noValidate>
        <label className="field">
          <span>CPF</span>
          <input value={cpf} onChange={(e) => setCpf(formatarCpf(e.target.value))} inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" />
          {cpf.length === 14 && !cpfValido(cpf) && <small className="field__erro" role="alert">Esse CPF não parece correto. Confira os números.</small>}
        </label>
        {pedirNome && (
          <label className="field">
            <span>Primeira vez aqui? Como você se chama?</span>
            <input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" placeholder="Seu nome" autoFocus />
          </label>
        )}
        {erro && <p className="erro" role="alert">{erro}</p>}
        <button className="btn btn--primary" disabled={!pronto || enviando}>{enviando ? 'Aguarde…' : 'Entrar'}</button>
        <p className="meta">O CPF evita contas repetidas e garante a cesta para a pessoa certa. Ele não fica guardado neste aparelho.</p>
      </form>

      {/* gov.br: próxima fase do projeto (precisa de credenciamento no Login Único). Só aparece como aviso. */}
      {CONFIG.GOVBR_REAL ? (
        <>
          <div className="ou"><span>ou</span></div>
          <button type="button" className="btn btn--govbr" disabled={enviando} onClick={() => executar(entrarComGovBr)}>
            Entrar com <b>gov.br</b>
          </button>
        </>
      ) : (
        <p className="meta">Em breve: entrar com a conta gov.br, sem digitar nada.</p>
      )}
    </Screen>
  );
}
