import { useEffect, useState } from 'react';
import { CLASSES, explicarAutomatico, pedidoExplicacao } from './preditivo.js';
import { VIAS } from '../../modelo/territorio.mjs';

const pct = (v) => `${Math.round(v * 100)}%`;
const NOME = { alto: 'Alto', medio: 'Médio', baixo: 'Baixo' };
const SIMBOLO = { alto: '▲', medio: '◆', baixo: '●' };

/** Selo de risco em 6 meses, usado na fila. */
export function SeloRisco({ a }) {
  if (!a) return <span className="apagado">—</span>;
  return (
    <span className={`risco risco--${a.classe}`} title={`Chance de agravar em 6 meses: ${pct(a.f180)}`}>
      <span aria-hidden="true">{SIMBOLO[a.classe]}</span> {pct(a.f180)}
    </span>
  );
}

/** Uma barra por horizonte, com a faixa de incerteza (5% a 95% do bootstrap) desenhada por cima. */
function Horizontes({ a }) {
  return (
    <ul className="horizontes">
      {a.horizontes.map((h) => (
        <li key={h.id}>
          <span className="horizontes__rotulo">{h.rotulo}</span>
          <span className="horizontes__trilho" role="img" aria-label={`${pct(h.chance)} de chance, entre ${pct(h.faixa[0])} e ${pct(h.faixa[1])}`}>
            <i className={`horizontes__valor risco-fundo--${h.chance >= CLASSES.alto ? 'alto' : h.chance >= CLASSES.medio ? 'medio' : 'baixo'}`} style={{ width: `${h.chance * 100}%` }} />
            <b className="horizontes__faixa" style={{ left: `${h.faixa[0] * 100}%`, width: `${Math.max(0.5, (h.faixa[1] - h.faixa[0]) * 100)}%` }} />
          </span>
          <strong>{pct(h.chance)}</strong>
          <small>{pct(h.faixa[0])}–{pct(h.faixa[1])}</small>
        </li>
      ))}
    </ul>
  );
}

const URL_EXPLICAR = `${import.meta.env?.BASE_URL ?? './'}api/explicar`;
// Publicado no GitHub Pages não há o servidor do LLM: some o botão e fica o texto automático.
const SEM_LLM = import.meta.env?.VITE_LLM_DESLIGADO === 'true';

/** Texto do fenômeno: automático na hora; com o botão, o LLM reescreve explicando (sem mudar os números). */
function Explicacao({ r, a }) {
  const automatico = explicarAutomatico(r, a);
  const [texto, setTexto] = useState(automatico);
  const [estado, setEstado] = useState('pronto'); // pronto | carregando | falhou
  const [motivo, setMotivo] = useState('');
  useEffect(() => { setTexto(explicarAutomatico(r, a)); setEstado('pronto'); setMotivo(''); }, [r, a]);

  const pedirIA = async () => {
    setEstado('carregando');
    try {
      const resp = await fetch(URL_EXPLICAR, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pedidoExplicacao(r, a)),
      });
      const corpo = await resp.json();
      if (corpo.origem !== 'llm') throw new Error(corpo.motivo || corpo.erro || 'LLM indisponível');
      setTexto(corpo);
      setEstado('pronto');
    } catch (erro) {
      setMotivo(erro.message);
      setEstado('falhou');
    }
  };

  return (
    <div className="explicacao">
      <div className="explicacao__topo">
        <h3>O que está acontecendo</h3>
        {texto.origem === 'llm'
          ? <span className="selo-ia">Explicado por IA · {texto.modelo}</span>
          : !SEM_LLM && <button type="button" className="botao botao--mini" onClick={pedirIA} disabled={estado === 'carregando'}>{estado === 'carregando' ? 'Pedindo à IA…' : 'Explicar com IA'}</button>}
      </div>
      <p>{texto.fenomeno}</p>
      <dl className="explicacao__prazos">
        <div><dt>Curto prazo</dt><dd>{texto.curto}</dd></div>
        <div><dt>Médio prazo</dt><dd>{texto.medio}</dd></div>
        <div><dt>Longo prazo</dt><dd>{texto.longo}</dd></div>
      </dl>
      <p><b>Prioridade:</b> {texto.prioridade}</p>
      <p className="explicacao__acao"><b>Ação recomendada:</b> {texto.acao}</p>
      {estado === 'falhou' && <p className="nota" role="status">A IA não respondeu ({motivo}). Mostrando o texto automático.</p>}
      {texto.origem !== 'llm' && estado !== 'falhou' && <p className="nota">Texto automático. Os números vêm do modelo estatístico; a IA só explica, sem alterá-los.</p>}
    </div>
  );
}

/** Bloco "Previsão de agravamento" da ficha do relato. */
export function PrevisaoRelato({ r, a }) {
  return (
    <section className="previsao-relato" aria-labelledby="previsao-relato-titulo">
      <h3 id="previsao-relato-titulo">
        Previsão de agravamento <span className={`risco risco--${a.classe}`}><span aria-hidden="true">{SIMBOLO[a.classe]}</span> {NOME[a.classe]}</span>
      </h3>
      <p className="nota">Chance de piorar a partir de hoje (aberto há {a.idade} dias). A faixa mostra a incerteza do modelo.</p>
      <Horizontes a={a} />
      {a.fatores.length > 0 && (
        <ul className="fatores">
          {a.fatores.map((f) => <li key={f.id}><b>{f.vezes}</b> {f.texto}</li>)}
        </ul>
      )}
      <p className="local-relato">
        <b>Local:</b> {VIAS[a.local.tipo_via].rotulo} · córrego a {a.local.corrego_m.toLocaleString('pt-BR')} m
        {a.local.densidade != null && <> · bairro com {a.local.densidade.toLocaleString('pt-BR')} hab/km²</>}
        <small> (características simuladas)</small>
      </p>
      <Explicacao r={r} a={a} />
    </section>
  );
}

/** Resumo executivo: quantos relatos em aberto estão em cada faixa de risco (dos que estão na fila). */
export function ResumoRisco({ riscos, ids }) {
  const lista = ids.map((id) => riscos.get(id)).filter(Boolean);
  const conta = (c) => lista.filter((a) => a.classe === c).length;
  const media = lista.length ? lista.reduce((s, a) => s + a.f180, 0) / lista.length : 0;
  return (
    <dl className="numeros numeros--risco cartao">
      <div className="risco-borda--alto"><dt>Risco alto</dt><dd>{conta('alto')}</dd><small title="50% ou mais de chance de piorar em 6 meses">50% ou mais</small></div>
      <div className="risco-borda--medio"><dt>Risco médio</dt><dd>{conta('medio')}</dd><small title="de 25% a 50% de chance de piorar em 6 meses">25% a 50%</small></div>
      <div className="risco-borda--baixo"><dt>Risco baixo</dt><dd>{conta('baixo')}</dd><small title="menos de 25% de chance de piorar em 6 meses">menos de 25%</small></div>
      <div className="risco-borda--media"><dt>Chance média</dt><dd>{pct(media)}</dd><small title="chance média de piorar em 6 meses, nos relatos da fila">de piorar em 6 meses</small></div>
    </dl>
  );
}

/** Explica o modelo para a banca e para a secretaria. Fica recolhido: abre com "Como a previsão funciona". */
export function ComoFunciona({ modelo }) {
  const v = modelo.validacao;
  const decimal = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  return (
    <details className="cartao metodo metodo--cartao" id="agravamento">
      <summary>Como a previsão de agravamento funciona</summary>
      <p className="sub">Para cada relato em aberto: a chance de o problema piorar em 30 dias, 6 meses e 2 anos.</p>
      <h3 className="subtitulo">Quanto cada fator multiplica o risco</h3>
      <table>
        <thead><tr><th>Fator</th><th className="num">Multiplica por</th><th>Faixa (95%)</th></tr></thead>
        <tbody>
          {modelo.razoes.map((f) => (
            <tr key={f.id}><td>{f.rotulo}</td><td className="num"><b>×{decimal(f.razao)}</b></td><td>{decimal(f.ic95[0])} a {decimal(f.ic95[1])}</td></tr>
          ))}
        </tbody>
      </table>
      <p className="nota">
        Método: modelo de sobrevivência de Cox, separado por categoria. Ele trata os casos consertados antes de piorar
        como "censurados" em vez de "não pioraram". Treinado em {modelo.treinado_com.casos.toLocaleString('pt-BR')} casos
        históricos ({modelo.treinado_com.agravaram.toLocaleString('pt-BR')} agravaram). Validação temporal: nos {v.casos_teste} casos
        de jun a nov/2025, que o treino não viu, o modelo pôs na frente quem agravou primeiro em {Math.round(v.indice_c_teste * 100)}% dos pares
        (índice C; 50% seria sorteio). Incerteza: {modelo.bootstrap.length} reamostragens (bootstrap).
        Os dados são <strong>fictícios</strong>: com o histórico real da prefeitura, o mesmo código aprende os pesos reais.
      </p>
    </details>
  );
}
