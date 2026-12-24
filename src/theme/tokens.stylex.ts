import * as stylex from '@stylexjs/stylex';

// A estrutura e os neutros vêm do sistema visual do WoobzY (frontend/src/styles/tokens.css).
// A cor é rara e cada uma quer dizer uma só coisa, em todo o site:
//   azul  (solid, link, soft)  o que é teu e o que é novo para ti, e publicar
//   tinta (act)                os botões principais dentro da folha
//   rosa  (like)               um gosto
//   verde (live)               está online
//   âmbar (saved)              guardado
//   tijolo (danger)            erro ou ação que apaga
// Se um elemento não diz nenhuma destas coisas, fica neutro.
const DARK = '@media (prefers-color-scheme: dark)';

export const bp = stylex.defineConsts({
  phone: '@media (max-width: 640px)',
  compact: '@media (max-width: 1000px)',
  medium: '@media (max-width: 1240px)',
});

export const c = stylex.defineVars({
  deck: { default: '#1f1b1c', [DARK]: '#1b1819' },
  deck2: { default: '#2f292b', [DARK]: '#2a2526' },
  deck3: { default: '#473f42', [DARK]: '#433b3d' },
  onDeckMuted: '#bdb5b7',
  wash: { default: '#ffffff', [DARK]: '#131112' },
  paper: { default: '#ffffff', [DARK]: '#1d1a1b' },
  inset: { default: '#f6f6f8', [DARK]: '#242021' },
  hover: { default: '#edeef0', [DARK]: '#2d2829' },
  edge: { default: '#e0e1e4', [DARK]: '#383233' },
  rule: { default: '#ebecee', [DARK]: '#2c2728' },
  field: { default: '#8d898c', [DARK]: '#8d8587' },
  ink: { default: '#1f1b1c', [DARK]: '#f7f4f4' },
  second: { default: '#454042', [DARK]: '#dcd6d7' },
  muted: { default: '#5f5a5d', [DARK]: '#b5adaf' },
  faint: { default: '#6e696c', [DARK]: '#a39b9d' },
  solid: { default: '#2a5bea', [DARK]: '#3a66f0' },
  solidHover: { default: '#1f49c8', [DARK]: '#2f57d8' },
  onSolid: '#ffffff',
  act: { default: '#1f1b1c', [DARK]: '#f7f4f4' },
  actHover: { default: '#473f42', [DARK]: '#dcd6d7' },
  onAct: { default: '#ffffff', [DARK]: '#1b1819' },
  link: { default: '#2450d3', [DARK]: '#9db5ff' },
  soft: { default: '#e8eefe', [DARK]: '#242c47' },
  like: { default: '#d42a55', [DARK]: '#ff7393' },
  live: { default: '#127a44', [DARK]: '#43cf89' },
  saved: { default: '#a86400', [DARK]: '#f2b93b' },
  danger: { default: '#ad2f1c', [DARK]: '#ffb09f' },
  rest: { default: '0 1px 2px #1f1b1c0f', [DARK]: '0 0 0 1px #383233' },
  float: { default: '0 2px 6px #1f1b1c12, 0 16px 40px -12px #1f1b1c33', [DARK]: '0 12px 32px #0009' },
});

export const font = stylex.defineConsts({
  body: '"DM Sans", system-ui, sans-serif',
  big: 'Manrope, "DM Sans", system-ui, sans-serif',
  figures: '"Barlow Condensed", "Arial Narrow", sans-serif',
});

export const ease = stylex.defineConsts({ out: 'cubic-bezier(.2,.8,.2,1)', spring: 'cubic-bezier(.3,1.25,.45,1)' });
