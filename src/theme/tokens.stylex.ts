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
  deck: 'light-dark(#edf1f8, #101b33)',
  deck2: 'light-dark(#f7f9fc, #1c2b49)',
  deck3: 'light-dark(#d6dfec, #354564)',
  wash: 'light-dark(#ffffff, #0b1325)',
  paper: 'light-dark(#ffffff, #152039)',
  inset: 'light-dark(#f3f6fb, #202c45)',
  hover: 'light-dark(#eaf0f8, #253553)',
  edge: 'light-dark(#dee5ef, #354360)',
  rule: 'light-dark(#e7edf5, #283653)',
  field: 'light-dark(#7d899e, #8394ae)',
  ink: 'light-dark(#152039, #f5f8ff)',
  second: 'light-dark(#34415a, #d8e2f6)',
  muted: 'light-dark(#54617a, #b8c5de)',
  faint: 'light-dark(#616d82, #a9b8d2)',
  solid: 'light-dark(#2a5bea, #3a66f0)',
  solidHover: 'light-dark(#1f49c8, #2f57d8)',
  onSolid: '#ffffff',
  act: 'light-dark(#2a5bea, #f5f8ff)',
  actHover: 'light-dark(#1f49c8, #d8e2f6)',
  onAct: 'light-dark(#ffffff, #101b33)',
  link: 'light-dark(#2450d3, #9db5ff)',
  soft: 'light-dark(#e8eefe, #242c47)',
  like: 'light-dark(#d42a55, #ff7393)',
  live: 'light-dark(#127a44, #43cf89)',
  saved: 'light-dark(#a86400, #f2b93b)',
  danger: 'light-dark(#bc001d, #ffb09f)',
  float: '0 2px 6px light-dark(#15203912, transparent), 0 16px 40px -12px light-dark(#15203933, #0009)',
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
