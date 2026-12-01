import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CONFIG } from '../config';
import { api } from '../services/api';
import { load, save, remove } from '../services/storage';
import { localAtual } from '../services/location';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const PONTOS_ZERO = { total: 0, meta: CONFIG.PONTOS_META, cestaLiberada: false };
const PAUSA_GPS_MS = 700; // depois da abertura, antes de o navegador perguntar do GPS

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

  // Abertura (components/Abertura.jsx): enquanto ela passa, o app não pede nada, para o pedido de GPS
  // do navegador não cobrir a entrada. Já vista nesta visita (recarregou a página): segue direto.
  const [aberturaPronta, setAberturaPronta] = useState(() => Boolean(sessionStorage.getItem('avisa:abertura-vista')));
  const terminarAbertura = useCallback(() => setAberturaPronta(true), []);

  // Tutorial de boas-vindas (components/Tutorial.jsx): uma vez por aparelho, logo depois da abertura.
  const [tutorialFeito, setTutorialFeito] = useState(() => Boolean(load('tutorial-feito', false)));
  const concluirTutorial = useCallback(() => {
    save('tutorial-feito', true);
    setTutorialFeito(true);
  }, []);

  // GPS para o "perto de você".
  // esperando: ainda sem resposta | pronto: temos um local (agora ou de outra visita) | negado: sem permissão ou sem sinal
  // Primeira visita: quem pede é o botão "Ativar GPS" do tutorial. Nas próximas: depois da abertura, com uma pausa curta.
  // Sem GPS, as telas usam o centro de Cotia. O relato pega o GPS de novo na hora de enviar.
  const [gps, setGps] = useState(() => (usuario?.localizacao ? 'pronto' : 'esperando'));
  const gpsPedido = useRef(false);
  const pedirGps = useCallback(() => {
    gpsPedido.current = true;
    return localAtual({ endereco: false })
      .then((localizacao) => {
        atualizarUsuario({ localizacao });
        setGps('pronto');
        return localizacao;
      })
      .catch((erro) => {
        setGps((antes) => (antes === 'pronto' ? 'pronto' : 'negado')); // local de outra visita continua valendo
        throw erro;
      });
  }, [atualizarUsuario]);
  const recusarGps = useCallback(() => {
    gpsPedido.current = true;
    setGps((antes) => (antes === 'pronto' ? 'pronto' : 'negado'));
  }, []);

  useEffect(() => {
    if (!aberturaPronta || !tutorialFeito || gpsPedido.current) return undefined;
    // marcado dentro do timeout: se o efeito for desfeito antes da pausa, o pedido ainda acontece
    const t = setTimeout(() => !gpsPedido.current && pedirGps().catch(() => {}), PAUSA_GPS_MS);
    return () => clearTimeout(t);
  }, [aberturaPronta, tutorialFeito, pedirGps]);

  const value = useMemo(
    () => ({ usuario, pontos, registrar, entrarComEmail, entrarComGoogle, entrarComCpf, entrarComGovBr, sair, atualizarUsuario, atualizarPontos, aplicarPontos, aberturaPronta, terminarAbertura, gps, pedirGps, recusarGps, tutorialFeito, concluirTutorial }),
    [usuario, pontos, registrar, entrarComEmail, entrarComGoogle, entrarComCpf, entrarComGovBr, sair, atualizarUsuario, atualizarPontos, aplicarPontos, aberturaPronta, terminarAbertura, gps, pedirGps, recusarGps, tutorialFeito, concluirTutorial]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
