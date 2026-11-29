import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet.heat';
import { CATEGORIAS } from './analise.js';
import limiteTexto from '../../limite/cotia_limite.geojson?raw';
import { anelDoLimite } from '../../limite/geometria.mjs';
import { CORREGOS } from '../../modelo/territorio.mjs';

const COR = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c.cor]));
const TITULO = { calor: 'Mapa de calor', pontos: 'Relatos no mapa', previsao: 'Onde os problemas vão surgir no próximo mês', agravamento: 'Risco de agravar dos relatos em aberto' };
// O que já aconteceu x o que a previsão aponta.
const GRUPOS = [
  { rotulo: 'Ocorrências', modos: [['calor', 'Calor'], ['pontos', 'Pontos']] },
  { rotulo: 'Previsão', modos: [['previsao', 'Onde vão surgir'], ['agravamento', 'Agravamento']] },
];
// Cor pela chance de agravar em 6 meses (mesmas faixas de preditivo.js).
const COR_RISCO = { alto: '#d03b3b', medio: '#e0a100', baixo: '#7d8a96' };
const LEGENDA = {
  calor: 'Cor: categoria. Mais forte: mais relatos e mais graves.',
  pontos: 'Cor: categoria. Tamanho: gravidade. Toque num ponto para ver o relato.',
  previsao: 'Cor: problema principal do bairro. Tamanho: relatos esperados. Contorno escuro: risco alto. Passe o mouse ou toque para ver o alerta.',
  agravamento: 'Relatos em aberto. Cor e calor: chance de piorar em 6 meses (vermelho = alto). Linha azul tracejada: córregos (traçado ilustrativo). Toque num ponto para ver a previsão.',
};
// Limite oficial de Cotia (IBGE), convertido para a ordem [lat, lon] do Leaflet.
const COTIA = anelDoLimite(JSON.parse(limiteTexto)).map(([lon, lat]) => [lat, lon]);
const MUNDO = [[-89, -179], [-89, 179], [89, 179], [89, -179]];
const enquadrar = (m) => m.fitBounds(L.latLngBounds(COTIA).pad(0.02));

// Escurece tudo fora do município e desenha o contorno.
function destacarCotia(m) {
  // Máscara abaixo dos dados; contorno acima deles. Nenhum dos dois captura cliques.
  const camadas = [['mascara', 350], ['contorno', 450]].map(([nome, z]) => {
    const painel = m.createPane(nome);
    painel.style.zIndex = z;
    painel.style.pointerEvents = 'none';
    return { pane: nome, renderer: L.svg({ pane: nome, padding: 1 }), interactive: false };
  });
  L.polygon([MUNDO, COTIA], { ...camadas[0], stroke: false, fillColor: '#22282e', fillOpacity: 0.5 }).addTo(m);
  L.polygon(COTIA, { ...camadas[1], fill: false, color: '#22282e', weight: 2.5 }).addTo(m);
}

// Bairros vizinhos: o nome vai para um lado do ponto, para um não cobrir o outro.
const LADO = {
  'Centro': 'esquerda',
  'Portão': 'direita',
  'Parque Miguel Mirizola': 'esquerda',
  'Parque Rincão': 'direita',
  'Granja Viana': 'acima',
  'Jardim da Glória': 'abaixo',
  'Água Espraiada': 'acima',
  'Caucaia do Alto': 'abaixo',
};

export default function Mapa({ relatos, bairros, foco, aoEscolher, previsao, riscos, grande = false }) {
  const [modo, setModo] = useState('pontos'); // pontos por padrão: os focos de cada categoria aparecem mais limpos
  const caixa = useRef(null);
  const mapa = useRef(null);
  const camada = useRef(null);
  const destaque = useRef(null);

  useEffect(() => {
    const m = L.map(caixa.current, { scrollWheelZoom: false, zoomSnap: 0.25 });
    enquadrar(m);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '© colaboradores do OpenStreetMap · Limite: IBGE',
      className: 'mapa-fundo',
    }).addTo(m);
    destacarCotia(m);
    // Nomes dos bairros: continuam situando o mapa mesmo sem internet.
    for (const b of bairros) {
      L.marker([b.lat, b.lon], {
        interactive: false,
        keyboard: false,
        icon: L.divIcon({
          className: `rotulo-bairro rotulo-bairro--${LADO[b.nome] ?? 'centro'}`,
          html: `<span>${b.nome}</span>`,
          iconSize: [0, 0],
        }),
      }).addTo(m);
    }
    mapa.current = m;
    // Como página inicial, o mapa pode ser criado antes de a caixa ter tamanho (e abriria no mundo inteiro):
    // enquadra Cotia assim que ela for medida.
    let enquadrado = false;
    const observador = new ResizeObserver(() => {
      if (!caixa.current?.clientWidth || !caixa.current.clientHeight) return;
      m.invalidateSize();
      if (!enquadrado) { enquadrar(m); enquadrado = true; }
    });
    observador.observe(caixa.current);
    return () => { observador.disconnect(); m.remove(); mapa.current = null; };
  }, [bairros]);

  useEffect(() => {
    const m = mapa.current;
    if (modo === 'agravamento') {
      // Só os relatos em aberto (os que têm previsão), seguindo os filtros de categoria, nível, bairro e período.
      // Com a situação "Aguardando" ou "Resolvidos" no filtro, não há relato em aberto e o mapa fica vazio.
      const lista = relatos.filter((r) => riscos.has(r.id));
      camada.current = L.layerGroup([
        // Córregos (traçado ilustrativo): estar perto de um aumenta a chance de agravar.
        ...CORREGOS.map((c) => L.polyline(c.pontos, { color: '#2a78d6', weight: 3, opacity: 0.7, dashArray: '6 5', interactive: false })),
        L.heatLayer(lista.map((r) => [r.lat, r.lon, riscos.get(r.id).f180]), {
          radius: 22, blur: 18, maxZoom: 13, minOpacity: 0.25, gradient: { 0.25: '#f2d16b', 0.5: '#e0a100', 0.8: '#d03b3b' },
        }),
        ...lista.map((r) => {
          const a = riscos.get(r.id);
          return L.circleMarker([r.lat, r.lon], {
            radius: 4 + a.f180 * 8, color: '#fff', weight: 1.5, fillColor: COR_RISCO[a.classe], fillOpacity: 0.95,
          }).bindTooltip(`${Math.round(a.f180 * 100)}% de chance de piorar em 6 meses`, { direction: 'top' })
            .on('click', () => aoEscolher(r));
        }),
      ]);
    } else if (modo === 'previsao') {
      // Um círculo por bairro: tamanho = relatos esperados no mês, cor = problema principal.
      const maior = Math.max(1, ...previsao.bairros.map((b) => b.esperado));
      camada.current = L.layerGroup(previsao.bairros.filter((b) => b.esperado > 0).map((b) =>
        L.circleMarker([b.lat, b.lon], {
          radius: 8 + 26 * Math.sqrt(b.esperado / maior),
          color: b.risco === 'alto' ? '#22282e' : '#fff',
          weight: b.risco === 'alto' ? 3 : 1.5,
          fillColor: COR[b.principal],
          fillOpacity: 0.55,
        }).bindTooltip(
          `<b>${b.bairro}</b> · cerca de ${b.esperado.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} relatos`
            + (b.alertas.length ? `<br>${b.alertas.map((a) => a.texto).join('<br>')}` : ''),
          { direction: 'top', className: 'rotulo-previsao' },
        )));
    } else if (modo === 'calor') {
      // Uma camada de calor por categoria, na mesma cor dos pontos.
      camada.current = L.layerGroup(CATEGORIAS.flatMap((c) => {
        const dela = relatos.filter((r) => r.categoria === c.id);
        if (!dela.length) return [];
        return L.heatLayer(
          dela.map((r) => [r.lat, r.lon, r.nivel / 3]),
          { radius: 13, blur: 11, maxZoom: 12, minOpacity: 0.35, gradient: { 0: c.cor, 1: c.cor } },
        );
      }));
    } else {
      camada.current = L.layerGroup(relatos.map((r) =>
        L.circleMarker([r.lat, r.lon], {
          radius: 3 + r.nivel * 2, color: '#fff', weight: 1.5, fillColor: COR[r.categoria], fillOpacity: 0.9,
        }).on('click', () => aoEscolher(r))));
    }
    camada.current.addTo(m);
    return () => { camada.current.remove(); };
  }, [relatos, modo, bairros, aoEscolher, previsao, riscos]);

  // Relato escolhido na fila de atendimento.
  useEffect(() => {
    if (!foco) return undefined;
    const m = mapa.current;
    m.setView([foco.lat, foco.lon], 15, { animate: false });
    destaque.current = L.circleMarker([foco.lat, foco.lon], {
      radius: 12, color: '#22282e', weight: 3, fillColor: COR[foco.categoria], fillOpacity: 0.9,
    }).addTo(m).on('click', () => aoEscolher(foco))
      // etiqueta fixa: deixa claro qual é o relato e que tocar abre a ficha com a foto
      .bindTooltip(`${foco.protocolo || 'Relato'} · toque para ver`, { permanent: true, interactive: true, direction: 'top', offset: [0, -12], className: 'etiqueta-foco' });
    caixa.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return () => { destaque.current.remove(); };
  }, [foco, bairros, aoEscolher]);

  return (
    <section className={`cartao cartao--mapa${grande ? ' cartao--mapa-grande' : ''}`}>
      <div className="cartao__topo">
        <div>
          <h2>{TITULO[modo]}</h2>
          <p className="sub">{LEGENDA[modo]}</p>
        </div>
        <div className="botoes">
          <button type="button" className="botao" onClick={() => enquadrar(mapa.current)}>Ver cidade</button>
          {GRUPOS.map((g) => (
            <div key={g.rotulo} className="grupo-modo">
              <span>{g.rotulo}</span>
              <div className="alternar" role="group" aria-label={`Mapa: ${g.rotulo}`}>
                {g.modos.map(([id, nome]) => (
                  <button key={id} type="button" aria-pressed={modo === id} onClick={() => setModo(id)}>{nome}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div ref={caixa} className="mapa" />
      <ul className="legenda">
        {modo === 'agravamento'
          ? [['alto', 'Alto (50% ou mais em 6 meses)'], ['medio', 'Médio (25% a 50%)'], ['baixo', 'Baixo (menos de 25%)']].map(([id, nome]) => (
            <li key={id}><i style={{ background: COR_RISCO[id] }} />{nome}</li>
          ))
          : CATEGORIAS.map((c) => <li key={c.id}><i style={{ background: c.cor }} />{c.rotulo}</li>)}
      </ul>
    </section>
  );
}
