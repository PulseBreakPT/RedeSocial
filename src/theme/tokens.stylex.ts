import * as stylex from '@stylexjs/stylex';

// A identidade está em docs/identidade.md. A cor é rara e cada uma quer dizer uma só coisa, em todo o site:
//   preto e branco (deck, act)  as cores da casa: moldura preta, folha branca, e o botão principal na cor contrária à do fundo
//   azul  (link, solid)    a segunda cor, e só a segunda: ligações, o que está por ler, as tuas mensagens. Nunca um fundo grande
//                          Em cima do preto é o azul claro do ponto do logótipo: o que é novo e onde estás
//   rosa  (like)           um gosto
//   verde (live)           está online
//   âmbar (saved)          guardado
//   vermelho (no, danger)  erro, ou dizer que não: recusar, apagar, tirar, terminar
// Se um elemento não diz nenhuma destas coisas, fica neutro. Os neutros são cinzentos frios, sem azul.
// Cada token traz os dois temas e quem decide é o color-scheme da página (prefs.ts). Não usar aqui
// prefers-color-scheme: dentro de um createTheme o StyleX repõe estes valores de origem, e a moldura
// passaria a seguir o sistema mesmo quando a pessoa escolheu o outro tema.

export const bp = stylex.defineConsts({
  phone: '@media (max-width: 640px)',
  compact: '@media (max-width: 1000px)',
  medium: '@media (max-width: 1240px)',
  /** Ecrãs grandes, com lugar para duas colunas ao lado do feed. */
  huge: '@media (min-width: 1700px)',
  /** Telemóvel deitado: há largura, falta altura. */
  short: '@media (max-height: 500px)',
});

export const c = stylex.defineVars({
  deck: 'light-dark(#ededf0, #141414)',
  deck2: 'light-dark(#f8f8f9, #2a2a2d)',
  deck3: 'light-dark(#d9d9dd, #3d3d41)',
  /** O chão da página: é sobre ele que assentam os cartões. */
  canvas: 'light-dark(#f0f0f2, #0f0f10)',
  wash: 'light-dark(#ffffff, #0f0f10)',
  paper: 'light-dark(#ffffff, #1c1c1e)',
  inset: 'light-dark(#f4f4f6, #262628)',
  hover: 'light-dark(#ededf0, #303033)',
  edge: 'light-dark(#e2e2e5, #434347)',
  rule: 'light-dark(#e8e8eb, #2c2c2f)',
  field: 'light-dark(#808086, #939399)',
  ink: 'light-dark(#141414, #ffffff)',
  second: 'light-dark(#333336, #e4e4e7)',
  muted: 'light-dark(#56565b, #c4c4c9)',
  faint: 'light-dark(#5f5f65, #b4b4ba)',
  solid: 'light-dark(#2a5cea, #2a5cea)',
  solidHover: 'light-dark(#1f49c8, #2f57d8)',
  onSolid: '#ffffff',
  act: 'light-dark(#141414, #ffffff)',
  actHover: 'light-dark(#333336, #e2e2e5)',
  onAct: 'light-dark(#ffffff, #141414)',
  link: 'light-dark(#2450d3, #a9bdff)',
  soft: 'light-dark(#ededf0, #303033)',
  like: 'light-dark(#d42a55, #ff7393)',
  live: 'light-dark(#127a44, #43cf89)',
  saved: 'light-dark(#a86400, #f2b93b)',
  danger: 'light-dark(#bc001d, #ffb09f)',
  float: '0 2px 6px light-dark(#14141414, transparent), 0 16px 40px -12px light-dark(#1414143d, #0009)',
});

// O verde é só para atender uma chamada e dizer «Vou». O vermelho cheio é só para o que apaga ou desliga.
export const say = stylex.defineConsts({
  yes: 'light-dark(#017936, #00843b)', yesHover: 'light-dark(#01642b, #017232)', no: 'light-dark(#d30022, #db2630)', noHover: 'light-dark(#af011b, #c41525)', noSoft: 'light-dark(#feeae7, #452422)',
});

export const font = stylex.defineConsts({
  body: '"DM Sans", system-ui, sans-serif',
  big: 'Manrope, "DM Sans", system-ui, sans-serif',
  figures: '"Barlow Condensed", "Arial Narrow", sans-serif',
});

export const ease = stylex.defineConsts({ out: 'cubic-bezier(.2,.8,.2,1)', spring: 'cubic-bezier(.3,1.25,.45,1)' });
