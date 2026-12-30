import * as stylex from '@stylexjs/stylex';
import { c } from './tokens.stylex';

/** A moldura segue o tema: cinzento claro no claro, azul-marinho no misto e no escuro. Só leva o que difere da folha: o resto o createTheme repõe. */
export const deckTheme = stylex.createTheme(c, {
  act: 'light-dark(#2a5cea, #2a5cea)',
  actHover: 'light-dark(#1f49c8, #2f57d8)',
  onAct: '#ffffff',
  paper: 'light-dark(#ffffff, #292929)',
  inset: 'light-dark(#f6f6f6, #292929)',
  hover: 'light-dark(#e6e6e6, #424242)',
  edge: 'light-dark(#d7d7d7, #424242)',
  rule: 'light-dark(#d7d7d7, #424242)',
  field: 'light-dark(#767676, #939393)',
  ink: 'light-dark(#191919, #ffffff)',
  muted: 'light-dark(#5c5c5c, #c9c9c9)',
  faint: 'light-dark(#5c5c5c, #b8b8b8)',
  soft: 'light-dark(#e2e9fd, #292929)',
  live: 'light-dark(#0f6a3b, #43cf89)',
  saved: 'light-dark(#8a5200, #f2b93b)',
});
/** Escuro nos dois temas, para o que tem imagem por trás ou passa por cima de tudo: histórias abertas, vídeos, avisos. */
const only = stylex.create({ dark: { colorScheme: 'dark' } });
export const night = [deckTheme, only.dark];

/** Contraste reforçado: textos secundários e contornos mais fortes. */
export const contrast = stylex.createTheme(c, {
  ink: 'light-dark(#000000, #ffffff)', second: 'light-dark(#191919, #ffffff)', muted: 'light-dark(#292929, #e1e1e1)', faint: 'light-dark(#343434, #d7d7d7)', edge: 'light-dark(#888888, #939393)', rule: 'light-dark(#b2b2b2, #646464)', field: 'light-dark(#464646, #c3c3c3)', link: 'light-dark(#173a9e, #c3d2ff)', wash: 'light-dark(#ffffff, #000000)', paper: 'light-dark(#ffffff, #111111)',
});
