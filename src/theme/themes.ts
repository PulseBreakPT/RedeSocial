import * as stylex from '@stylexjs/stylex';
import { c } from './tokens.stylex';

/** A moldura segue o tema: cinzento claro no claro, grafite no misto e no escuro. Só leva o que difere da folha: o resto o createTheme repõe. */
export const deckTheme = stylex.createTheme(c, {
  act: 'light-dark(#2a5bea, #3a66f0)',
  actHover: 'light-dark(#1f49c8, #2f57d8)',
  onAct: '#ffffff',
  paper: 'light-dark(#ffffff, #2f292b)',
  inset: 'light-dark(#f7f7f9, #2f292b)',
  hover: 'light-dark(#d9dbe2, #473f42)',
  edge: 'light-dark(#cdd0d9, #473f42)',
  rule: 'light-dark(#cdd0d9, #473f42)',
  field: 'light-dark(#7a767a, #8d8587)',
  ink: 'light-dark(#1f1b1c, #ffffff)',
  muted: 'light-dark(#5f5a5d, #bdb5b7)',
  faint: 'light-dark(#5f5a5d, #a39b9d)',
  soft: 'light-dark(#dbe4fd, #242c47)',
  live: 'light-dark(#0f6a3b, #43cf89)',
  saved: 'light-dark(#8a5200, #f2b93b)',
});
/** Escuro nos dois temas, para o que tem imagem por trás ou passa por cima de tudo: histórias abertas, vídeos, avisos. */
const only = stylex.create({ dark: { colorScheme: 'dark' } });
export const night = [deckTheme, only.dark];

/** Contraste reforçado: textos secundários e contornos mais fortes. */
export const contrast = stylex.createTheme(c, {
  ink: 'light-dark(#000000, #ffffff)', second: 'light-dark(#1f1b1c, #ffffff)', muted: 'light-dark(#2f292b, #e6e0e2)', faint: 'light-dark(#3a3336, #dcd6d7)', edge: 'light-dark(#8d898c, #8d8587)', rule: 'light-dark(#b5b1b3, #6b6264)', field: 'light-dark(#4b4548, #c9c1c3)', link: 'light-dark(#173a9e, #c3d2ff)', wash: 'light-dark(#ffffff, #000000)', paper: 'light-dark(#ffffff, #141112)',
});
