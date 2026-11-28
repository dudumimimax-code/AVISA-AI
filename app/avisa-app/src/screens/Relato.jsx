import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Screen from '../components/Screen';
import PhotoCapture, { Miniatura } from '../components/PhotoCapture';
import CategoryPicker from '../components/CategoryPicker';
import { IconCheck } from '../components/Icons';
import { CATEGORIAS, CONFIG } from '../config';
import { useApp } from '../state/AppContext';
import { api } from '../services/api';
import { guardarProtocolo } from '../services/protocolos';
import { formatarCep } from '../services/location';

const PASSOS = ['Qual é o problema?', 'Fotografe o problema', 'Confira e envie'];

// Um assunto por tela: (1) tipo  (2) fotos  (3) revisão e envio.
export default function Relato() {
  const { usuario, atualizarPontos } = useApp();
  const nav = useNavigate();
  const [passo, setPasso] = useState(0);
  const [fotos, setFotos] = useState([]);
  const [categoria, setCategoria] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  const local = usuario.localizacao || {};
  const onde = local.endereco || (local.cep ? `CEP ${formatarCep(local.cep)}` : 'Localização do aparelho');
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
        localizacao: usuario.localizacao,
      });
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
      voltar={() => (passo === 0 ? nav('/inicio') : !enviando && setPasso(passo - 1))}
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
          {erro && <p className="erro" role="alert">{erro}</p>}
          <button
            type="button"
            className="btn btn--primary"
            disabled={!podeSeguir || enviando}
            onClick={ultimo ? enviar : () => setPasso(passo + 1)}
          >
            {!ultimo ? avancar : enviando ? 'A IA está analisando…' : 'Enviar relato'}
          </button>
        </>
      }
    >
      {passo === 0 && (
        <>
          <CategoryPicker value={categoria} onChange={setCategoria} />
          <a className="alerta" href="tel:193">Fogo agora? Ligue 193 antes de relatar.</a>
        </>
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
              <p className="meta">{fotos.length} fotos</p>
            </div>
          </div>
        </>
      )}
    </Screen>
  );
}
