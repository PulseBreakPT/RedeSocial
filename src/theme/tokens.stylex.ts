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
  deck: 'light-dark(#f1f1f1, #141414)',
  deck2: 'light-dark(#f9f9f9, #292929)',
  deck3: 'light-dark(#dfdfdf, #424242)',
  wash: 'light-dark(#ffffff, #0e0e0e)',
  paper: 'light-dark(#ffffff, #191919)',
  inset: 'light-dark(#f6f6f6, #242424)',
  hover: 'light-dark(#f0f0f0, #333333)',
  edge: 'light-dark(#e5e5e5, #404040)',
  rule: 'light-dark(#ededed, #333333)',
  field: 'light-dark(#858585, #939393)',
  ink: 'light-dark(#191919, #ffffff)',
  second: 'light-dark(#404040, #e2e2e2)',
  muted: 'light-dark(#5c5c5c, #c5c5c5)',
  faint: 'light-dark(#696969, #b8b8b8)',
  solid: 'light-dark(#2a5cea, #2a5cea)',
  solidHover: 'light-dark(#1f49c8, #2f57d8)',
  onSolid: '#ffffff',
  act: 'light-dark(#2a5cea, #ffffff)',
  actHover: 'light-dark(#1f49c8, #e2e2e2)',
  onAct: 'light-dark(#ffffff, #141414)',
  link: 'light-dark(#2a5cea, #a0b6f6)',
  soft: 'light-dark(#edf1fe, #292929)',
  like: 'light-dark(#d42a55, #ff7393)',
  live: 'light-dark(#127a44, #43cf89)',
  saved: 'light-dark(#a86400, #f2b93b)',
  danger: 'light-dark(#bc001d, #ffb09f)',
  float: '0 2px 6px light-dark(#19191912, transparent), 0 16px 40px -12px light-dark(#19191933, #0009)',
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
