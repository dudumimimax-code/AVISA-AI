import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Screen from '../components/Screen';
import GoogleButton from '../components/GoogleButton';
import SenhaInput from '../components/SenhaInput';
import { IconCheck } from '../components/Icons';
import { useApp } from '../state/AppContext';
import { formatarCpf, cpfValido } from '../services/cpf';
import { emailValido, REQUISITOS_SENHA, senhaValida } from '../services/validacao';

// Acesso: criar conta (nome, e-mail, CPF e senha) ou entrar (e-mail e senha). Google nos dois casos.
export default function Cadastro() {
  const { registrar, entrarComEmail, entrarComGoogle } = useApp();
  const nav = useNavigate();
  const [modo, setModo] = useState('criar'); // 'criar' | 'entrar'
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [cpf, setCpf] = useState('');
  const [senha, setSenha] = useState('');
  const [senha2, setSenha2] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  const criar = modo === 'criar';
  const pronto = criar
    ? nome.trim().length >= 2 && emailValido(email) && cpfValido(cpf) && senhaValida(senha) && senha === senha2
    : emailValido(email) && senha.length > 0;

  function trocarModo(novo) {
    setModo(novo);
    setErro('');
    setSenha('');
    setSenha2('');
  }

  async function executar(acao) {
    setErro('');
    setEnviando(true);
    try {
      await acao();
      nav('/relatar', { replace: true }); // as rotas protegidas pedem o que ainda faltar (CPF, localização)
    } catch (e) {
      setErro(e.message || 'Não foi possível continuar. Tente de novo.');
      setEnviando(false);
    }
  }

  function enviar(e) {
    e.preventDefault();
    const em = email.trim().toLowerCase();
    executar(() => (criar ? registrar({ nome: nome.trim(), email: em, cpf, senha }) : entrarComEmail({ email: em, senha })));
  }

  return (
    <Screen
      titulo={criar ? 'Crie sua conta para avisar' : 'Entre na sua conta'}
      subtitulo="Cada conta é de uma pessoa real. Assim os relatos chegam à prefeitura com credibilidade."
    >
      <div className="tabs" role="tablist" aria-label="Tipo de acesso">
        <button type="button" role="tab" aria-selected={criar} className={'tab' + (criar ? ' is-active' : '')} onClick={() => trocarModo('criar')}>Criar conta</button>
        <button type="button" role="tab" aria-selected={!criar} className={'tab' + (!criar ? ' is-active' : '')} onClick={() => trocarModo('entrar')}>Já tenho conta</button>
      </div>

      <form className="form" onSubmit={enviar} noValidate>
        {criar && (
          <label className="field">
            <span>Nome</span>
            <input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" placeholder="Seu nome completo" />
          </label>
        )}

        <label className="field">
          <span>E-mail</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" placeholder="voce@email.com" />
        </label>

        {criar && (
          <label className="field">
            <span>CPF</span>
            <input value={cpf} onChange={(e) => setCpf(formatarCpf(e.target.value))} inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" />
            {cpf.length === 14 && !cpfValido(cpf) && <small className="field__erro" role="alert">Esse CPF não parece correto. Confira os números.</small>}
            <small className="field__ajuda">Usado só para evitar contas duplicadas e entregar a cesta à pessoa certa.</small>
          </label>
        )}

        <SenhaInput rotulo="Senha" value={senha} onChange={setSenha} autoComplete={criar ? 'new-password' : 'current-password'} />

        {criar && (
          <>
            <ul className="reqs" aria-label="Requisitos da senha">
              {REQUISITOS_SENHA.map((r) => {
                const ok = r.ok(senha);
                return (
                  <li key={r.id} className={ok ? 'is-ok' : ''}>
                    {ok ? <IconCheck width={16} height={16} /> : <i aria-hidden="true">•</i>} {r.texto}
                  </li>
                );
              })}
            </ul>
            <SenhaInput rotulo="Repita a senha" value={senha2} onChange={setSenha2} autoComplete="new-password" />
            {senha2 && senha !== senha2 && <p className="field__erro" role="alert">As senhas não são iguais.</p>}
          </>
        )}

        {erro && <p className="erro" role="alert">{erro}</p>}

        <button className="btn btn--primary" disabled={!pronto || enviando}>
          {enviando ? 'Aguarde…' : criar ? 'Criar conta' : 'Entrar'}
        </button>
      </form>

      <div className="ou"><span>ou</span></div>
      <GoogleButton onCredencial={(c) => executar(() => entrarComGoogle(c))} onErro={setErro} desabilitado={enviando} />
    </Screen>
  );
}
