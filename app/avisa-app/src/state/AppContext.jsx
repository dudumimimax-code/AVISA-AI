import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CONFIG } from '../config';
import { api } from '../services/api';
import { load, save, remove } from '../services/storage';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const PONTOS_ZERO = { total: 0, meta: CONFIG.PONTOS_META, cestaLiberada: false };

export function AppProvider({ children }) {
  const [usuario, setUsuario] = useState(() => load('usuario', null));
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
  const entrarComGoogle = useCallback(async (credencial) => iniciarSessao(await api.loginGoogle({ credencial })), [iniciarSessao]);

  const atualizarUsuario = useCallback((patch) => {
    setUsuario((prev) => {
      const novo = { ...prev, ...patch };
      if (patch.localizacao) save('loc:' + prev.id, patch.localizacao);
      save('usuario', novo);
      return novo;
    });
  }, []);

  const sair = useCallback(() => {
    ['usuario', 'pontos', 'token'].forEach(remove);
    setUsuario(null);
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

  const value = useMemo(
    () => ({ usuario, pontos, registrar, entrarComEmail, entrarComGoogle, sair, atualizarUsuario, atualizarPontos, aplicarPontos }),
    [usuario, pontos, registrar, entrarComEmail, entrarComGoogle, sair, atualizarUsuario, atualizarPontos, aplicarPontos]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
