import { useCallback, useEffect, useState } from 'react';
import { apagarRascunho, lerRascunho, salvarRascunho } from '../services/rascunho';
import { useNavigate } from 'react-router-dom';
import Screen from '../components/Screen';
import PhotoCapture, { Miniatura } from '../components/PhotoCapture';
import CategoryPicker from '../components/CategoryPicker';
import AvisosRelato from '../components/AvisosRelato';
import Guia from '../components/Guia';
import { IconCheck } from '../components/Icons';
import { CATEGORIAS, CONFIG, GUIA_CATEGORIA } from '../config';
import { useApp } from '../state/AppContext';
import { api } from '../services/api';
import { guardarProtocolo } from '../services/protocolos';
import { formatarCep, localAtual } from '../services/location';
import { anelDoLimite, dentro } from '../../../../dados/limite/geometria.mjs';
import limiteCotia from '../../../../dados/limite/cotia_limite.geojson?raw';

const COTIA = anelDoLimite(JSON.parse(limiteCotia));

const PASSOS = ['Qual é o problema?', 'Fotografe o problema', 'Confira e envie'];

// Um assunto por tela: (1) tipo  (2) fotos  (3) revisão e envio.
// Guia da primeira visita (components/Guia.jsx): o coração do app, em 3 passos curtos.
const GUIA_RELATAR = [
  { alvo: '.cats', titulo: 'Comece pelo problema', texto: 'Toque no que você viu na rua. Fogo agora? Ligue 193 antes de relatar.' },
  { alvo: '.etapas', titulo: '3 passos, menos de 1 minuto', texto: 'Escolha o problema, tire de 3 a 5 fotos no local e envie. O GPS marca onde é.' },
  { alvo: '.avisos', titulo: 'A IA confere na hora', texto: 'Em segundos a IA analisa as fotos. Relato aceito vai para a Prefeitura e vale 1 ponto.' },
];

export default function Relato() {
  const { usuario, pontos, atualizarPontos } = useApp();
  const nav = useNavigate();
  const [passo, setPasso] = useState(0);
  const [fotos, setFotos] = useState([]);
  const [categoria, setCategoria] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [restaurado, setRestaurado] = useState(false);

  // Volta o rascunho (a página pode ter sido recarregada ao abrir a câmera) e depois guarda cada mudança.
  useEffect(() => {
    lerRascunho(usuario.id).then((r) => {
      if (r) {
        setCategoria(r.categoria ?? null);
        setFotos(r.fotos || []);
        setPasso(r.passo || 0);
      }
      setRestaurado(true);
    });
  }, [usuario.id]);
  useEffect(() => {
    if (restaurado) salvarRascunho(usuario.id, { categoria, fotos, passo });
  }, [restaurado, usuario.id, categoria, fotos, passo]);

  // O relato vale para onde a pessoa está agora, não para o CEP do cadastro. A câmera do celular, aberta pelo
  // navegador, entrega a foto sem o GPS (o Android tira por privacidade), então quem diz o lugar é o GPS do aparelho.
  // A busca começa já nas fotos, quando a pessoa está no local. Sem permissão ou sem sinal: fica o CEP do cadastro.
  const [gps, setGps] = useState({ estado: 'parado', local: null });
  const procurarGps = useCallback(() => {
    setGps({ estado: 'buscando', local: null });
    localAtual()
      .then((l) => setGps({ estado: 'ok', local: l }))
      .catch((e) => setGps({ estado: 'falhou', local: null, motivo: e.message }));
  }, []);
  useEffect(() => {
    if (gps.estado === 'parado') procurarGps();
  }, [passo, gps.estado, procurarGps]);

  // Sem GPS agora: a última posição conhecida, ou o centro de Cotia (aproximado, fora do antifraude).
  const cadastro = usuario.localizacao || { ...CONFIG.CENTRO_COTIA, origem: 'aproximada' };
  const local = gps.local || cadastro;
  const ondeCadastro = cadastro.endereco || (cadastro.cep ? `CEP ${formatarCep(cadastro.cep)}` : 'Cotia (local aproximado)');
  // GPS fora do município: avisa antes de enviar (a API da IA também recusa)
  const foraDeCotia = gps.local ? !dentro(gps.local.lat, gps.local.lng, COTIA) : false;
  const onde = gps.local ? gps.local.endereco || 'Onde você está agora' : ondeCadastro;
  const faltam = Math.max(CONFIG.FOTOS_MINIMO - fotos.length, 0);
  const podeSeguir = [categoria, faltam === 0, categoria && faltam === 0][passo];
  const ajuda = passo === 1 ? ` Tire pelo menos ${CONFIG.FOTOS_MINIMO} fotos (no máximo ${CONFIG.FOTOS_MAXIMO}).` : '';
  const avancar = passo === 1 && faltam > 0 ? (faltam === 1 ? 'Falta 1 foto' : `Faltam ${faltam} fotos`) : 'Continuar';
  const ultimo = passo === PASSOS.length - 1;

  async function enviar() {
    setErro('');
    setEnviando(true);
    try {
      const relato = await api.criarRelato({
        usuarioId: usuario.id,
        fotos,
        categoria,
        localizacao: local,
      });
      await apagarRascunho(usuario.id);
      guardarProtocolo(usuario.id, relato, onde);
      atualizarPontos();
      nav('/resultado', { state: { relato } });
    } catch (e) {
      setErro(e.message || 'Não conseguimos enviar. Confira a conexão e tente de novo.');
      setEnviando(false);
    }
  }

  return (
    <Screen
      barra="Novo relato"
      voltar={() => {
        if (passo > 0) return !enviando && setPasso(passo - 1);
        apagarRascunho(usuario.id); // saiu do relato: começa do zero na próxima vez
        nav('/inicio');
      }}
      titulo={PASSOS[passo]}
      subtitulo={`Passo ${passo + 1} de ${PASSOS.length}.${ajuda}`}
      topo={
        <ol className="etapas" aria-label="Etapas do relato">
          {PASSOS.map((nome, i) => (
            <li key={nome} className={i < passo ? 'is-feita' : i === passo ? 'is-atual' : ''} aria-current={i === passo ? 'step' : undefined}>
              <b aria-label={nome}>{i < passo ? <IconCheck width={18} height={18} /> : i + 1}</b>
            </li>
          ))}
        </ol>
      }
      rodape={
        <>
          {ultimo && foraDeCotia && (
            <p className="erro" role="alert">Você está fora de Cotia. O AVISA.AÍ recebe só problemas dentro do município.</p>
          )}
          {erro && <p className="erro" role="alert">{erro}</p>}
          <button
            type="button"
            className="btn btn--primary"
            disabled={!podeSeguir || enviando || (ultimo && foraDeCotia)}
            onClick={ultimo ? enviar : () => setPasso(passo + 1)}
          >
            {!ultimo ? avancar : enviando ? 'A IA está analisando…' : 'Enviar relato'}
          </button>
        </>
      }
    >
      {passo === 0 && (
        <>
          <Guia id="relatar" passos={GUIA_RELATAR} />
          <CategoryPicker value={categoria} onChange={setCategoria} />
          <a className="alerta" href="tel:193">Fogo agora? Ligue 193 antes de relatar.</a>
        </>
      )}
      {passo === 0 && (
        <AvisosRelato
          local={onde}
          gps={gps}
          faltamPontos={Math.max(pontos.meta - pontos.total, 0)}
          confirmacoes={CONFIG.CONFIRMACOES_NECESSARIAS}
        />
      )}

      {passo === 1 && GUIA_CATEGORIA[categoria] && (
        <details className="guia" open={fotos.length === 0}>
          <summary>O que a IA aceita como “{CATEGORIAS.find((c) => c.id === categoria)?.rotulo}”</summary>
          <ul className="guia__lista guia__lista--sim">
            {GUIA_CATEGORIA[categoria].vale.map((t) => <li key={t}>{t}</li>)}
          </ul>
          <p className="guia__nao">Não vale:</p>
          <ul className="guia__lista guia__lista--nao">
            {GUIA_CATEGORIA[categoria].naoVale.map((t) => <li key={t}>{t}</li>)}
          </ul>
          <p className="meta">Tire as fotos agora, no local: foto antiga ou da internet faz a IA desconfiar.</p>
        </details>
      )}
      {passo === 1 && <PhotoCapture fotos={fotos} onChange={setFotos} />}

      {ultimo && (
        <>
          <div className="photo__grade">
            {fotos.map((arquivo, i) => (
              <Miniatura key={i} arquivo={arquivo} alt={`Foto ${i + 1} do problema`} />
            ))}
          </div>
          <div className="card">
            <div className="card__body">
              <h2>{CATEGORIAS.find((c) => c.id === categoria)?.rotulo}</h2>
              <p className="meta">{onde}</p>
              {gps.estado === 'ok' && <p className="meta">Local pelo GPS do celular, agora.</p>}
              {gps.estado === 'buscando' && <p className="meta" role="status">Procurando sua localização…</p>}
              {gps.estado === 'falhou' && (
                <p className="meta" role="status">
                  {gps.motivo} Vamos usar um local aproximado.{' '}
                  <button type="button" className="link" onClick={procurarGps}>Tentar de novo</button>
                </p>
              )}
              <p className="meta">{fotos.length} fotos</p>
            </div>
          </div>
        </>
      )}
    </Screen>
  );
}
