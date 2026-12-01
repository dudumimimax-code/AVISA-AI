import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Screen from '../components/Screen';
import {
  IconBusca, IconCamera, IconCesta, IconCheck, IconDocumento, IconGrafico, IconPessoas, IconSeta, IconTelefone,
} from '../components/Icons';
import { useApp } from '../state/AppContext';
import { api } from '../services/api';
import { listarProtocolos } from '../services/protocolos';

const SERVICOS = [
  { to: '/relatar', rotulo: 'Relatar um problema', Icone: IconCamera },
  { to: '/tasks', rotulo: 'Confirmar relatos', Icone: IconPessoas, contador: true },
  { to: '/protocolos', rotulo: 'Meus protocolos', Icone: IconDocumento },
  { to: '/tasks?aba=resolvidos', rotulo: 'Resolvidos', Icone: IconCheck },
  { to: '/painel', rotulo: 'Painel de dados', Icone: IconGrafico },
  { href: 'tel:193', rotulo: 'Fogo? Ligue 193', Icone: IconTelefone },
];

// minúsculas e sem acento, para "inicio" achar "Início"
const simples = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function Servico({ to, href, rotulo, Icone, quantidade }) {
  const conteudo = (
    <>
      <Icone width={24} height={24} />
      <span>{rotulo}</span>
      {quantidade > 0 ? <span className="servico__qtd">{quantidade}</span> : <IconSeta width={18} height={18} />}
    </>
  );
  return (
    <li>
      {href ? <a className="servico" href={href}>{conteudo}</a> : <Link className="servico" to={to}>{conteudo}</Link>}
    </li>
  );
}

export default function Servicos() {
  const { usuario, pontos } = useApp();
  const nav = useNavigate();
  const [busca, setBusca] = useState('');
  const [pendentes, setPendentes] = useState(0);
  const feitos = Math.min(pontos.total, pontos.meta);
  const faltam = pontos.meta - feitos;

  useEffect(() => {
    const { lat, lng } = usuario.localizacao || {};
    api
      .listarTasks({ usuarioId: usuario.id, lat, lng })
      .then((lista) => setPendentes(lista.length))
      .catch(() => setPendentes(0)); // sem backend de tasks, só não mostra o número
  }, [usuario]);

  const termo = simples(busca.trim());
  const servicos = SERVICOS.filter((s) => !termo || simples(s.rotulo).includes(termo));
  const protocolos = termo
    ? listarProtocolos(usuario.id).filter((p) => simples(`${p.protocolo} ${p.endereco}`).includes(termo))
    : [];

  return (
    <Screen
      barra="Meus serviços"
      voltar={() => nav('/inicio')}
      hero={
        <>
          <h1>{usuario.nome ? `Olá, ${usuario.nome.split(' ')[0]}` : 'Olá!'}</h1>
          <p>Sua cartela: {feitos} de {pontos.meta} pontos</p>
          <div className="progresso" aria-hidden="true">
            {Array.from({ length: pontos.meta }, (_, i) => (
              <i key={i} className={i < feitos ? 'on' : ''} />
            ))}
          </div>
        </>
      }
    >
      {/* O prêmio logo de cara: o que falta e o atalho mais rápido para chegar lá */}
      <section className="bonus" aria-label="Seu prêmio">
        <span className="bonus__icone"><IconCesta /></span>
        <div className="bonus__texto">
          {pontos.cestaLiberada ? (
            <>
              <b>Sua cesta básica está liberada!</b>
              <span>Mostre a tela de Pontos no Mercado Parceiro.</span>
            </>
          ) : (
            <>
              <b>Faltam {faltam} {faltam === 1 ? 'ação' : 'ações'} para ganhar uma cesta básica</b>
              <span>Viu um problema por perto? Cada relato vale 1 ponto.</span>
            </>
          )}
        </div>
        {/* Relatar vem primeiro: a pessoa fotografa o que está à sua frente, sem ir até o relato de outro vizinho */}
        <Link className="btn btn--primary bonus__btn" to={pontos.cestaLiberada ? '/pontos' : '/relatar'}>
          {pontos.cestaLiberada ? 'Ver como retirar' : 'Relatar um problema'}
        </Link>
      </section>

      <label className="busca">
        <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar serviço ou protocolo" aria-label="Buscar serviço ou protocolo" />
        <IconBusca width={22} height={22} />
      </label>

      <ul className="servicos">
        {servicos.map((s) => (
          <Servico key={s.rotulo} {...s} quantidade={s.contador ? pendentes : 0} />
        ))}
        {protocolos.map((p) => (
          <Servico key={p.id} to={`/protocolos/${p.id}`} rotulo={p.protocolo || `Relato ${p.id}`} Icone={IconDocumento} />
        ))}
      </ul>
      {servicos.length + protocolos.length === 0 && <p className="vazio">Nada encontrado para “{busca}”.</p>}
    </Screen>
  );
}
