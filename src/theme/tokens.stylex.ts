import * as stylex from '@stylexjs/stylex';

// A estrutura e os neutros vêm do sistema visual do WoobzY (frontend/src/styles/tokens.css).
// A cor é rara e cada uma quer dizer uma só coisa, em todo o site:
//   azul  (solid, link, soft)  o que é teu e o que é novo para ti, e publicar
//   tinta (act)                os botões principais dentro da folha
//   rosa  (like)               um gosto
//   verde (live)               está online
//   âmbar (saved)              guardado
//   verde (yes)                dizer que sim: aceitar, confirmar, guardar, juntar-me
//   vermelho (no, danger)      erro, ou dizer que não: recusar, apagar, tirar, terminar
// Se um elemento não diz nenhuma destas coisas, fica neutro.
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
  deck: 'light-dark(#e6e7ec, #1b1819)',
  deck2: 'light-dark(#f7f7f9, #2a2526)',
  deck3: 'light-dark(#d3d5dd, #433b3d)',
  wash: 'light-dark(#ffffff, #131112)',
  paper: 'light-dark(#ffffff, #1d1a1b)',
  inset: 'light-dark(#f6f6f8, #242021)',
  hover: 'light-dark(#edeef0, #2d2829)',
  edge: 'light-dark(#e0e1e4, #383233)',
  rule: 'light-dark(#ebecee, #2c2728)',
  field: 'light-dark(#8d898c, #8d8587)',
  ink: 'light-dark(#1f1b1c, #f7f4f4)',
  second: 'light-dark(#454042, #dcd6d7)',
  muted: 'light-dark(#5f5a5d, #b5adaf)',
  faint: 'light-dark(#6e696c, #a39b9d)',
  solid: 'light-dark(#2a5bea, #3a66f0)',
  solidHover: 'light-dark(#1f49c8, #2f57d8)',
  onSolid: '#ffffff',
  act: 'light-dark(#1f1b1c, #f7f4f4)',
  actHover: 'light-dark(#473f42, #dcd6d7)',
  onAct: 'light-dark(#ffffff, #1b1819)',
  link: 'light-dark(#2450d3, #9db5ff)',
  soft: 'light-dark(#e8eefe, #242c47)',
  like: 'light-dark(#d42a55, #ff7393)',
  live: 'light-dark(#127a44, #43cf89)',
  saved: 'light-dark(#a86400, #f2b93b)',
  danger: 'light-dark(#bc001d, #ffb09f)',
  float: '0 2px 6px light-dark(#1f1b1c12, transparent), 0 16px 40px -12px light-dark(#1f1b1c33, #0009)',
});

// Os botões que dizem sim e não. A mesma luz, saturação e contraste do azul (`solid`), só com outro tom; no verde é o máximo que o ecrã mostra.
export const say = stylex.defineConsts({
  yes: 'light-dark(#017936, #00843b)', yesHover: 'light-dark(#01642b, #017232)', no: 'light-dark(#d30022, #db2630)', noHover: 'light-dark(#af011b, #c41525)', noSoft: 'light-dark(#feeae7, #452422)',
});

export const font = stylex.defineConsts({
  body: '"DM Sans", system-ui, sans-serif',
  big: 'Manrope, "DM Sans", system-ui, sans-serif',
  figures: '"Barlow Condensed", "Arial Narrow", sans-serif',
});

export const ease = stylex.defineConsts({ out: 'cubic-bezier(.2,.8,.2,1)', spring: 'cubic-bezier(.3,1.25,.45,1)' });
