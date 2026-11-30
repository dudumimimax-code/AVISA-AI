import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CONFIG } from '../config';
import { api } from '../services/api';
import { load, save, remove } from '../services/storage';
import { localAtual } from '../services/location';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const PONTOS_ZERO = { total: 0, meta: CONFIG.PONTOS_META, cestaLiberada: false };

// Sem tela de login: cada aparelho ganha um usuário anônimo na primeira visita (guarda pontos, protocolos e
// as tasks já confirmadas). gov.br entra aqui quando o login real existir.
function usuarioDoAparelho() {
  const salvo = load('usuario', null);
  if (salvo) return salvo;
  const novo = { id: 'anon-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), nome: '', cpfCadastrado: true, localizacao: null };
  save('usuario', novo);
  return novo;
}

export function AppProvider({ children }) {
  const [usuario, setUsuario] = useState(usuarioDoAparelho);
  const [pontos, setPontos] = useState(() => load('pontos', PONTOS_ZERO));

  const aplicarPontos = useCallback((p) => {
    save('pontos', p);
    setPontos(p);
  }, []);

  // Qualquer forma de entrar (cadastro, e-mail/senha, Google) termina aqui.
  // O token de sessão fica separado do usuário. Senha e CPF nunca são guardados no aparelho.
  const iniciarSessao = useCallback((resultado) => {
    const { token, ...u } = resultado;
    const usuarioComLocal = { ...u, localizacao: load('loc:' + u.id, null) }; // lembra o CEP de quem já usou antes
    save('token', token);
    save('usuario', usuarioComLocal);
    setUsuario(usuarioComLocal);
    return usuarioComLocal;
  }, []);

  const registrar = useCallback(async (dados) => iniciarSessao(await api.registrar(dados)), [iniciarSessao]);
  const entrarComEmail = useCallback(async (dados) => iniciarSessao(await api.entrar(dados)), [iniciarSessao]);
  const entrarComCpf = useCallback(async (dados) => iniciarSessao(await api.entrarComCpf(dados)), [iniciarSessao]);
  // TODO gov.br real: redirecionar ao Login Único e mandar o `code` da volta para o backend (api.loginGovBr).
  const entrarComGovBr = useCallback(async () => iniciarSessao(await api.loginGovBr({ codigo: 'demo' })), [iniciarSessao]);
  const entrarComGoogle = useCallback(async (credencial) => iniciarSessao(await api.loginGoogle({ credencial })), [iniciarSessao]);

  const atualizarUsuario = useCallback((patch) => {
    setUsuario((prev) => {
      const novo = { ...prev, ...patch };
      if (patch.localizacao) save('loc:' + prev.id, patch.localizacao);
      save('usuario', novo);
      return novo;
    });
  }, []);

  // Começa do zero neste aparelho (novo usuário anônimo). Não há mais botão: fica para a sessão vencida.
  const sair = useCallback(() => {
    ['usuario', 'pontos', 'token'].forEach(remove);
    setUsuario(usuarioDoAparelho());
    setPontos(PONTOS_ZERO);
  }, []);

  // O backend respondeu 401 com sessão ativa: token vencido ou inválido
  useEffect(() => {
    window.addEventListener('avisa:sessao-expirada', sair);
    return () => window.removeEventListener('avisa:sessao-expirada', sair);
  }, [sair]);

  const atualizarPontos = useCallback(async () => {
    if (!usuario) return;
    try {
      aplicarPontos(await api.obterPontos(usuario.id));
    } catch {
      /* mantém o último valor conhecido */
    }
  }, [usuario?.id, aplicarPontos]);

  useEffect(() => {
    atualizarPontos();
  }, [atualizarPontos]);

  // Não existe mais a etapa do CEP. Para as listas "perto de você", tenta o GPS em segundo plano, sem travar nada;
  // sem permissão, as telas usam o centro de Cotia. O relato pega o GPS de novo na hora de enviar.
  useEffect(() => {
    if (!usuario || usuario.localizacao) return;
    localAtual()
      .then((localizacao) => atualizarUsuario({ localizacao }))
      .catch(() => {});
  }, [usuario?.id, usuario?.localizacao, atualizarUsuario]);

  const value = useMemo(
    () => ({ usuario, pontos, registrar, entrarComEmail, entrarComGoogle, entrarComCpf, entrarComGovBr, sair, atualizarUsuario, atualizarPontos, aplicarPontos }),
    [usuario, pontos, registrar, entrarComEmail, entrarComGoogle, entrarComCpf, entrarComGovBr, sair, atualizarUsuario, atualizarPontos, aplicarPontos]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
