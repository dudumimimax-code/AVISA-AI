// Resumo do dia na Visão geral: manchete + 3 pontos escritos pelo LLM a partir dos fatos do painel.
// Aparece na hora com o texto automático e troca pelo do LLM quando ele responde (POST /api/resumo).
import { useEffect, useState } from 'react';
import { reais } from './Negocio.jsx';
import { resumoAutomatico } from './resumo.js';

const URL_RESUMO = `${import.meta.env?.BASE_URL ?? './'}api/resumo`;

export default function ResumoDoDia({ fatos, frases, economia, aoIrPrioridades }) {
  const chave = JSON.stringify(fatos);
  const [resumo, setResumo] = useState(() => resumoAutomatico(fatos, frases));
  const [estado, setEstado] = useState('carregando'); // carregando | pronto | falhou
  const [motivo, setMotivo] = useState('');

  useEffect(() => {
    let vivo = true;
    setResumo(resumoAutomatico(fatos, frases));
    setEstado('carregando');
    fetch(URL_RESUMO, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: chave })
      .then((r) => r.json())
      .then((corpo) => {
        if (!vivo) return;
        if (corpo.origem !== 'llm') throw new Error(corpo.motivo || corpo.erro || 'LLM indisponível');
        setResumo(corpo);
        setEstado('pronto');
      })
      .catch((erro) => { if (vivo) { setMotivo(erro.message); setEstado('falhou'); } });
    return () => { vivo = false; };
    // A chave (os fatos em texto) já muda quando qualquer fato muda.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);

  return (
    <section className="cartao resumo" aria-live="polite">
      <div className="cartao__topo">
        <div>
          <h2>Resumo do dia</h2>
          <p className="sub">Da cidade inteira (não segue os filtros), a partir dos indicadores, da fila e das previsões.</p>
        </div>
        {resumo.origem === 'llm'
          ? <span className="selo-ia">Escrito por IA · {resumo.modelo}</span>
          : estado === 'carregando' && <span className="selo-carregando">Gerando com IA…</span>}
      </div>
      <p className="resumo__manchete">{resumo.manchete}</p>
      <ol className="insights insights--grade">
        {resumo.pontos.map((p) => (
          <li key={p.titulo}>
            <h3>{p.titulo}</h3>
            <p>{p.texto}</p>
            <p className="acao">Ação: {p.acao}</p>
          </li>
        ))}
        <li className="insights__dinheiro">
          <h3>Esperar custa caro</h3>
          <p>Atender agora os {economia.quantidade} relatos em aberto evita cerca de <b>{reais(economia.total)}</b> em reparos maiores nos próximos 6 meses.</p>
          <p className="acao">
            <a href="#/prioridades" onClick={(e) => { e.preventDefault(); aoIrPrioridades(); }}>Ver prioridades e premissas de custo →</a>
          </p>
        </li>
      </ol>
      {resumo.origem === 'llm' && <p className="nota">Os números vêm do painel; a IA só escreve o texto, e um verificador descarta qualquer número que não veio dos dados.</p>}
      {estado === 'falhou' && <p className="nota" role="status">A IA não respondeu ({motivo}). Mostrando o resumo automático.</p>}
    </section>
  );
}
