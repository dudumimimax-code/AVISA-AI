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

Não é tutorial: são duas telas rápidas no azul da abertura, que já levam ao mapa.

1. **Uma frase + GPS:** "Viu um problema na cidade? Avisa aí." O app ajuda a Prefeitura de Cotia a encontrar problemas ambientais; com o GPS, mostra o que está perto. Botões **Ativar GPS** e "Agora não". O pedido do navegador sai do toque no botão (aceito com mais frequência).
2. **O gancho, com mini-mapa:** mapa no estilo do painel, centrado na pessoa (ponto azul com halo) e com um círculo tracejado laranja de 2 km. Os relatos vão **pingando um por um** (bolinha na cor da categoria + onda pulsando), e o **número grande sobe junto** a cada ping. Tocar num ping abre um balão com a **foto**, o que é, a distância e a situação (o mesmo balão do mapa do Início). Fotos de exemplo vêm da pasta do painel (`./painel/fotos`, com crédito do Wikimedia, obrigatório pela licença); as reais vêm da IA no Render. A foto só baixa quando o balão abre. Embaixo: quantos precisam de vizinhos, a recompensa e "Ver o que está perto de mim".
   - **Sem relatos a 2 km:** "Não encontramos nenhum relato perto de você. Que bom! Quer relatar alguma coisa?", com "Relatar um problema" e "Ver o mapa de Cotia".
   - **Sem GPS:** o mesmo, a partir do centro de Cotia.
   - **Relatos:** os reais da planilha + os de exemplo enquanto for protótipo. No produto final, `VITE_RELATOS_EXEMPLO=false` (em `config.js`) e só os reais pingam, no Início também.

- Código: `src/components/Tutorial.jsx` (pings e mini-mapa em `MiniMapa`; estilos `.ping` e `.voce` em `styles.css`); visual de mapa comum em `src/services/mapaCotia.js`; conta os relatos com `src/services/perto.js` (o mesmo cálculo do Início, então o número bate).
- Aparece uma vez por aparelho (`tutorial-feito` no localStorage). Para ver de novo: limpar os dados do site.

## 3. Início novo: mapa primeiro

**Por quê:** o Início antigo (cartela + lista de serviços) não dava uma boa primeira impressão.

**Como ficou** (`src/screens/Inicio.jsx`):

1. Mapa com o mesmo visual do painel: fundo em cinza, fora de Cotia escurecido e o contorno oficial do município (IBGE). Abre mostrando Cotia inteira e fica preso nela: dá para aproximar, mas não para arrastar até outra cidade. Mostra os relatos abertos, nas cores do painel: buraco laranja, lixo roxo, esgoto azul, desmatamento verde. Bolinha maior = nível mais grave. Tocar abre um balão com categoria, situação e bairro.
2. Título "O que está acontecendo perto de você", com "N relatos abertos a até 2 km · N precisam de você".
3. Botão verde **Relatar aqui**.
4. Os 4 relatos mais próximos, com distância e situação. Os reais (que precisam de vizinhos) abrem a task.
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

Itens: **Meus serviços** (o Início antigo: cartela, busca e atalhos), Meus protocolos, Resolvidos, Blog e relatório da IA, Painel de dados, Fogo agora? Ligue 193.

- Código: `src/components/Menu.jsx`; montado em `Screen.jsx`.
- Abre como gaveta pela direita; fecha no X, tocando fora, com Esc ou ao trocar de tela.
- É renderizado no `body` (portal), senão ficava atrás da barra de baixo.
- Meus serviços: `src/screens/Servicos.jsx`, rota `#/servicos`, com "←" de volta ao Início.

## 5. Brilho na aba Pontos

A estrela da barra de baixo ganhou uma luz amarela pulsando de leve. A estrela continua azul, para não fugir da identidade do app; só o brilho é amarelo.

- Classe `.nav__item--brilho` em `styles.css`; marcada com `brilho: true` em `BottomNav.jsx`.
- Para tirar ou levar o brilho para outra aba, basta mudar essa marcação.

## 6. O que mudou por baixo (sem tela nova)

- **Tasks** publicadas leem os relatos reais pela IA no Render, que lê a planilha.
- **Confirmar com foto** agora grava na planilha. Com 10 confirmações, o relato vira "confirmado" e aparece no painel da secretaria em até 20 s. Antes ficava só no celular.
- Ao abrir o app, ele já "acorda" a IA no Render (o plano grátis dorme após 15 min).

## Pontos para você olhar

- [ ] Abertura: duração (10 s) e frase. Vale testar com gente de fora.
- [ ] Boas-vindas: texto da primeira tela e o gancho do número.
- [ ] Início: altura do mapa em celular pequeno (o botão Relatar precisa aparecer sem rolar?).
- [ ] Início: 4 relatos na lista é o número certo?
- [ ] Menu: ordem dos itens e se "Meus serviços" é o melhor nome.
- [ ] Brilho de Pontos: intensidade. Hoje pulsa sempre; pode pulsar só quando houver ponto novo.
- [ ] Sem login, uma pessoa pode confirmar o mesmo relato de vários celulares. Aceitável no protótipo; com gov.br, resolve.

## Como testar no PC

```
npm.cmd install --prefix app/avisa-app
npm.cmd run dev --prefix app/avisa-app
```

Abra no navegador em modo celular (F12 › ícone de celular). Para ver a abertura de novo, feche e reabra a aba.
