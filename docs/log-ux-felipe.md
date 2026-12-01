# Log de UX do app · 30/11/2026

Para: Felipe (UX do app do cidadão, `app/avisa-app`)
De: Carlos

O secretário do Meio Ambiente pediu um protótipo funcionando. O app foi publicado no GitHub Pages e mudou bastante na entrada. Abaixo, o que mudou, por quê e onde mexer.

- App: https://dudumimimax-code.github.io/AVISA-AI/
- Painel: https://dudumimimax-code.github.io/AVISA-AI/painel/

## 1. Sem tela de login

**Por quê:** no pitch, a tela de CPF foi a maior barreira. A pessoa travava antes de ver o app.

**Como ficou:** o app abre direto. Cada aparelho ganha um usuário anônimo na primeira visita, que guarda pontos, protocolos e as tasks já confirmadas. Não tem mais botão Sair.

- Usuário anônimo: `src/state/AppContext.jsx` (`usuarioDoAparelho`).
- Saíram: `Cadastro.jsx`, `CompletarCadastro.jsx`, `Localizacao.jsx`, `GoogleButton.jsx`, `SenhaInput.jsx`.
- Links antigos (`#/cadastro`) caem no Início.
- gov.br continua sendo a próxima fase: quando entrar, o login volta como opção, não como porta de entrada.

## 2. Tela de abertura

Fundo azul, "AVISA.AÍ" entra crescendo, traço laranja e a frase **"O aplicativo dos 300 mil fiscais."** com "Cotia inteira de olho na cidade." embaixo.

- Dura 10 s, com uma barrinha laranja de carregamento embaixo (tempo de ler e sensação de app abrindo). Tocar em qualquer lugar pula.
- Aparece uma vez por visita (`sessionStorage`): reabrir a aba mostra de novo; navegar entre abas, não.
- Respeita "reduzir movimento" do sistema.
- Código: `src/components/Abertura.jsx`; estilos em `styles.css` (bloco "Abertura").
- O "300 mil" é a população de Cotia (fonte no CONTEXTO.md). Se mudar a frase, manter número com fonte.

## 2b. Boas-vindas (primeira vez no aparelho)

Não é tutorial: **uma tela** no azul da abertura e, logo depois, o próprio Início. O "tutorial" acontece no Início, sem a pessoa perceber.

1. **Uma frase + GPS:** "Viu um problema na cidade? Avisa aí." O app ajuda a Prefeitura de Cotia a encontrar problemas ambientais; com o GPS, mostra o que está perto. Botões **Ativar GPS** e "Agora não". O pedido do navegador sai do toque no botão (aceito com mais frequência).
2. **Respondeu (sim ou não), cai direto no Início em modo gancho** (`#/inicio?gancho=1`). Sem tela no meio:
   - o mapa **voa** de Cotia inteira até a pessoa (1,2 s) e desenha o círculo tracejado laranja de 2 km;
   - os relatos perto **pingam um por um** (bolinha na cor da categoria + onda pulsando), e o **número grande sobe junto** logo abaixo do mapa ("6 relatos abertos a até 2 km de você");
   - depois vem "N precisam de vizinhos para confirmar. Toque nos pontos para ver.", o cartão de pontos e o botão **Pular e explorar o app** (vira "Explorar o app" quando os pings terminam). Pular fecha o gancho na hora, no mesmo mapa, e mostra o Início normal;
   - **Sem relatos a 2 km:** "Não encontramos nenhum relato perto de você. Que bom! Quer relatar alguma coisa?", com **Relatar um problema** e "Explorar o app";
   - **Sem GPS, ou fora de Cotia:** o mesmo, a partir do centro de Cotia.
   - **Ver depois:** o menu ☰ ganhou **Relatos perto de mim**, que repete o gancho. A tela avisa isso embaixo.
   - **Todo Início aproxima:** mesmo fora do gancho, toda vez que o Início abre o mapa voa de Cotia inteira até os 2 km da pessoa (sem os pings caindo um a um).
   - **"Reduzir movimento" ligado no sistema** (comum em Windows enxuto, com efeitos de animação desligados): antes o ping parava de piscar. Agora não cresce nem cai, mas segue piscando com um halo fixo que acende e apaga devagar. O brilho da aba Pontos também continua.
   - O `?gancho=1` sai da URL assim que o modo liga: voltar de um detalhe cai no Início normal, sem repetir os pings.
   - **Relatos:** os reais da planilha + os de exemplo enquanto for protótipo. No produto final, `VITE_RELATOS_EXEMPLO=false` (em `config.js`) e só os reais pingam.

- Código: boas-vindas em `src/components/Tutorial.jsx` (só a tela do GPS); gancho em `src/screens/Inicio.jsx` (`Mapa` com `animar`, constantes no topo: 12 pings no máximo, 420 ms entre eles, voo de 1,2 s); estilos `.ping`, `.voce` e `.inicio__numero` em `styles.css`.
- Aparece uma vez por aparelho (`tutorial-feito` no localStorage). Para ver de novo: limpar os dados do site, ou menu › Relatos perto de mim.

## 2c. Tocar num relato: foto, Ver detalhes e Ver rota

Tocar num ping (ou bolinha) abre um balão com a **foto**, o que é, a distância, a situação e dois botões:

- **Ver detalhes:** relato real abre a task (onde dá para confirmar com foto); relato de exemplo abre a tela nova **Relato** (`#/relato/:id`, `src/screens/RelatoDetalhe.jsx`): foto grande com crédito, situação, andamento em 4 etapas (Relatado › Validado › Prefeitura atendendo › Resolvido), data, quem validou, protocolo, **Ver rota até aqui** e "Relatar outro problema".
- **Ver rota:** abre o Google Maps a pé até o relato. Só o destino vai no link; a origem é o celular de quem abre (não mandamos a localização da pessoa para fora).
- Fotos de exemplo vêm da pasta do painel (`./painel/fotos`, com crédito do Wikimedia, obrigatório pela licença); as reais vêm da IA no Render. A foto só baixa quando o balão abre.
- A lista do Início também abre o detalhe de todos os relatos agora (antes só os reais).
- Código do balão: `balaoRelato`, `rotaAte` e `detalheDe` em `src/services/mapaCotia.js`.

## 3. Início novo: mapa primeiro

**Por quê:** o Início antigo (cartela + lista de serviços) não dava uma boa primeira impressão.

**Como ficou** (`src/screens/Inicio.jsx`):

1. Mapa com o mesmo visual do painel: fundo em cinza, fora de Cotia escurecido e o contorno oficial do município (IBGE). Abre mostrando Cotia inteira e fica preso nela: dá para aproximar, mas não para arrastar até outra cidade. Mostra os relatos abertos, nas cores do painel: buraco laranja, lixo roxo, esgoto azul, desmatamento verde. Os que estão a até 2 km **pingam** (piscam sem parar), dentro do círculo tracejado; os mais longe são bolinhas paradas (maior = nível mais grave). Tocar abre o balão da seção 2c.
2. Título "O que está acontecendo perto de você", com "N relatos abertos a até 2 km · N precisam de você".
3. Botão verde **Relatar aqui**.
4. **Cartão de progresso** (no lugar da lista dos 4 relatos, que os pings tornaram desnecessária): cartão azul com anel que **enche ao aparecer** (amarelo com brilho), estrela pulsando no centro com o total de pontos, o **nível de fiscal** ("Nível 2 · Fiscal do bairro"), uma casinha por ponto, "Faltam 3 pontos para o nível 3." e "5 relatos · 2 confirmações". Uma faixa de luz passa devagar pelo cartão. Tocar leva à aba Pontos. Sobe um nível a cada 5 pontos (`PONTOS_META`); nomes em `NIVEIS`: Vizinho atento, Fiscal do bairro, Fiscal de Cotia, Guardião de Cotia. Código: `src/components/ProgressoPontos.jsx`; estilos `.progresso` em `styles.css`. Aparece também no gancho, no lugar do aviso da recompensa.
   - **Decisão do Carlos (01/12):** o cartão **não promete prêmio** (nada de cesta básica): prometer para a população gera demanda que talvez a gente não consiga atender, e o que se promete tem que ser entregue. Pelo mesmo motivo, saiu a "Missão de agora +1".
5. Aviso no rodapé: o mapa mistura relatos de exemplo com os reais.

Detalhes:

- Dados: relatos de exemplo de `dados/base_simulada.json` (situação aguardando, confirmado ou em atendimento) + relatos reais da planilha (os que esperam vizinhos).
- **GPS:** na primeira visita, quem pede é o botão das boas-vindas. Nas próximas, o app espera a abertura terminar e dá 0,7 s de pausa antes de pedir (`PAUSA_GPS_MS` em `AppContext.jsx`). O pedido nunca cobre a abertura.
- **Enquanto o GPS não responde,** o Início mostra "Procurando onde você está" (alfinete com ondas) em vez do mapa, com o botão "Usar o centro de Cotia" para quem não quer responder.
- Negou ou sem sinal: segue pelo centro de Cotia, e a tela diz isso. Local de outra visita continua valendo.
- Visual copiado de `dados/dashboard/src/Mapa.jsx` (`destacarCotia` e `.mapa-fundo`). Se o painel mudar o estilo, mudar nos dois.
- O mapa ocupa 46% da altura da tela (`.inicio__mapa`). Ajuste aqui se o botão ficar escondido em celular pequeno.

## 4. Menu hambúrguer (☰)

No canto direito da barra do topo, em todas as telas principais (telas de etapa, com "←", não têm).

Itens: **Relatos perto de mim** (repete o gancho), **Meus serviços** (o Início antigo: cartela, busca e atalhos), Meus protocolos, Resolvidos, Blog e relatório da IA, Painel de dados, Fogo agora? Ligue 193.

- Código: `src/components/Menu.jsx`; montado em `Screen.jsx`.
- Abre como gaveta pela direita; fecha no X, tocando fora, com Esc ou ao trocar de tela.
- É renderizado no `body` (portal), senão ficava atrás da barra de baixo.
- Meus serviços: `src/screens/Servicos.jsx`, rota `#/servicos`, com "←" de volta ao Início.

## 5. Brilho na aba Pontos

A estrela da barra de baixo ganhou uma luz amarela pulsando de leve. A estrela continua azul, para não fugir da identidade do app; só o brilho é amarelo.

- Classe `.nav__item--brilho` em `styles.css`; marcada com `brilho: true` em `BottomNav.jsx`.
- Para tirar ou levar o brilho para outra aba, basta mudar essa marcação.

## 5b. Sem cesta básica no app

**Decisão do Carlos (01/12):** a ideia da cesta é boa para ganhar a população, mas prometer gera demanda que talvez a gente não consiga atender, e o que se promete tem que ser entregue. A palavra "cesta básica" saiu de todo o app; ficou **"recompensa"**, sem dizer qual.

- Aba Pontos: "Faltam 5 pontos para a recompensa"; cartela completa diz "Em breve, as recompensas serão anunciadas aqui."
- Meus serviços, aviso da tela Relatar e cartela de carimbos: "recompensa".
- Relatório da IA (patrocínio de exemplo): "Relatório apoiado pelo Mercado Parceiro", sem falar de cesta.
- Os parceiros de exemplo em "Mais recompensas" continuam, marcados como exemplo. Vale revisar se ficam no protótipo.

## 5c. Tasks: cartões com foto

Cada relato para confirmar virou um cartão com:

- **Foto do problema** em cima (faixa na cor da categoria e selo com a distância). Sem foto ou foto quebrada: o ícone grande da categoria em fundo da mesma cor.
- Título + nível.
- **Onde fica:** rua · bairro, buscado pelas coordenadas do relato no OpenStreetMap (Nominatim, uma consulta por vez e guardado no aparelho; só vão as coordenadas do relato). Sem resposta: "Região do <bairro mais próximo>".
- **Distância** da pessoa (sem GPS ou fora de Cotia: do centro de Cotia).
- **Uma frase sobre o problema:** a descrição da IA, quando houver; senão, uma frase padrão por categoria (até 3 linhas).
- Barra de quantos vizinhos já confirmaram e **Ver relato**.
- Código: `TaskCard` em `src/screens/Tasks.jsx`, nome do lugar em `src/services/lugar.js`, estilos `.tcard` em `styles.css`.

## 5d. Guia na primeira visita de Tasks, Blog e Pontos

Sem tela azul: a explicação aparece em cima da própria aba. Tudo escurece de leve, menos a parte explicada (recorte com contorno laranja pulsando), e um balão branco curto fica logo abaixo. São 2 ou 3 passos, com "Pular" e "Próximo"/"Entendi".

- **Tasks:** o que são (a IA pediu ajuda a quem mora perto) › vá até o local e confirme (10 vizinhos e o relato segue para a Prefeitura; 1 ponto) › aba Resolvidos.
- **Blog:** destaques da semana › relatório da IA do seu bairro › notícias que importam.
- **Pontos:** duas formas de ganhar › sua cartela (nível de fiscal, sem prometer prêmio).
- **Painel:** ainda sem guia (mais complexo, fica para depois).
- Uma vez por aparelho e por aba (`guia-tasks`, `guia-blog`, `guia-pontos` no localStorage). Só começa depois das boas-vindas e quando o conteúdo carregou.
- Código: `src/components/Guia.jsx` (passos em cada tela: `GUIA_TASKS`, `GUIA_BLOG`, `GUIA_PONTOS`); estilos `.coach` em `styles.css` (`.guia` já existia para outra coisa).
- Subtítulo de Pontos virou "Cada ajuda à cidade vira ponto. Junte pontos e suba de nível de fiscal." (antes: "Os pontos viram prêmio").

## 5e. Resolvidos com antes e depois

A aba Tasks › Resolvidos usa o mesmo cartão das Tasks, com:

- **Antes e depois** lado a lado. Antes: foto do banco de treino da IA (não são reais). Depois: por enquanto, um selo verde "Resolvido · Foto da Prefeitura após o serviço", até a Prefeitura mandar fotos de verdade (não inventamos foto de conserto).
- Título, nível, bairro e distância.
- **Relatório do atendimento, automático** (ninguém precisa escrever): "13 dias até o conserto", selo "Abaixo da média"/"Acima da média", barras comparando com a média de Cotia para a categoria e a linha Relatado › Validado (pela IA ou por N vizinhos) › Resolvido, com datas.
- Mostra os 8 resolvidos da base fictícia mais perto da pessoa. Médias de hoje: buraco 43 dias, descarte 36, esgoto 26, desmatamento 24.
- Código: `src/components/Resolvidos.jsx`; dados em `RESOLVIDOS_EXEMPLO`, `MEDIA_DIAS` e `resolvidosPerto` em `src/services/perto.js`; estilos `.rcard` em `styles.css`.

## 5f. Menos texto e uma identidade só (01/12, pedido do Carlos)

O app começou a ter texto demais. Regra nova: **Início chamativo; o resto, enxuto.** Explicação longa só no detalhe (Ver relato) ou no guia de primeira visita.

- **Tasks:** subtítulo virou "Confirme as evidências dos seus vizinhos. Cada confirmação vale 1 ponto." (saiu "a IA ficou em dúvida"). O cartão perdeu a frase de descrição; o que a IA viu aparece só em Ver relato.
- **Resolvidos:** ficou só "13 dias até o conserto", o selo "Abaixo/Acima da média" e o protocolo. Saíram as barras de comparação e a linha do tempo. O "depois" agora tem **foto ilustrativa** por categoria (Wikimedia Commons, selo "Foto ilustrativa" e crédito): asfalto novo, rua limpa do centro de Cotia, boca de lobo limpa, plantio de mudas nativas. Arquivos em `public/depois/` com `creditos.json`.
- **Relatar:** as categorias viraram **4 quadrados (2 x 2)** com ícone grande na cor do mapa; o escolhido ganha borda na cor e selo de check (`CategoryPicker.jsx`, estilos `.cat`). Ganhou guia de 3 passos: comece pelo problema › 3 passos em menos de 1 minuto › a IA confere na hora.
- **Blog:** sem a faixa azul (cabeçalho igual às outras abas, "Blog · Notícias de Cotia."); o cartão do relatório da IA ficou só com a manchete e "Ver o relatório"; os **patrocinados continuam** (o Carlos quer mostrar a quem contrata que patrocínio é fonte de renda); guia com textos de uma linha.
- **Pontos:** refeita com a linguagem do Início e do Relatar: o mesmo **cartão azul** de progresso no topo, **dois quadrados** para ganhar (Relatar e Confirmar, selo "+1"), a escada de **níveis de fiscal** (feito, atual com estrela, próximos) e **3 recompensas de parceiros de exemplo** (Pizzaria: rodízio com 20%; Supermercado: 10% na compra do mês; Mercearia: cupom de R$ 15), com selo "Patrocinado", barra de progresso e a nota "Parceiros de exemplo". Saiu a cartela tracejada.
- **Regra dos prêmios (Carlos, 01/12):** o app não promete prêmio próprio (nada de cesta básica). Patrocinados de exemplo, com nome genérico e marcados, ficam: mostram ao cliente que patrocínio é fonte de renda. Lista em `RECOMPENSAS` (`config.js`).

## 6. O que mudou por baixo (sem tela nova)

- **Tasks** publicadas leem os relatos reais pela IA no Render, que lê a planilha.
- **Confirmar com foto** agora grava na planilha. Com 10 confirmações, o relato vira "confirmado" e aparece no painel da secretaria em até 20 s. Antes ficava só no celular.
- Ao abrir o app, ele já "acorda" a IA no Render (o plano grátis dorme após 15 min).

## Pontos para você olhar

- [ ] Abertura: duração (10 s) e frase. Vale testar com gente de fora.
- [ ] Boas-vindas: texto da tela do GPS e o gancho no Início (velocidade dos pings, voo do mapa).
- [ ] Pings no Início normal: piscar sempre é bom ou cansa? Dá para piscar só no gancho.
- [ ] Tela Relato: as 4 etapas e os dados mostrados bastam?
- [ ] Início: altura do mapa em celular pequeno (o botão Relatar precisa aparecer sem rolar?).
- [ ] Resolvidos: as fotos ilustrativas do depois passam a sensação de solução sem enganar?
- [ ] Guias: textos e número de passos. Escurecer 55% é o bastante?
- [ ] Tasks: a foto de 168 px de altura e a frase padrão por categoria funcionam?
- [ ] Início: cartão de pontos. A faixa de luz passando é demais? Os nomes dos níveis funcionam?
- [ ] Menu: ordem dos itens e se "Meus serviços" é o melhor nome.
- [ ] Brilho de Pontos: intensidade. Hoje pulsa sempre; pode pulsar só quando houver ponto novo.
- [ ] Sem login, uma pessoa pode confirmar o mesmo relato de vários celulares. Aceitável no protótipo; com gov.br, resolve.

## Como testar no PC

```
npm.cmd install --prefix app/avisa-app
npm.cmd run dev --prefix app/avisa-app
```

Abra no navegador em modo celular (F12 › ícone de celular). Para ver a abertura de novo, feche e reabra a aba.
