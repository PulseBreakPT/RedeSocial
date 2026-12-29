import * as stylex from '@stylexjs/stylex';
import { c } from './tokens.stylex';

/** A moldura segue o tema: cinzento claro no claro, azul-marinho no misto e no escuro. Só leva o que difere da folha: o resto o createTheme repõe. */
export const deckTheme = stylex.createTheme(c, {
  act: 'light-dark(#2a5bea, #3a66f0)',
  actHover: 'light-dark(#1f49c8, #2f57d8)',
  onAct: '#ffffff',
  paper: 'light-dark(#ffffff, #1c2b49)',
  inset: 'light-dark(#f3f6fb, #1c2b49)',
  hover: 'light-dark(#dee6f3, #344563)',
  edge: 'light-dark(#ccd7e8, #344563)',
  rule: 'light-dark(#ccd7e8, #344563)',
  field: 'light-dark(#7a767a, #8394ae)',
  ink: 'light-dark(#152039, #ffffff)',
  muted: 'light-dark(#54617a, #bac8e3)',
  faint: 'light-dark(#54617a, #a9b8d2)',
  soft: 'light-dark(#dbe4fd, #242c47)',
  live: 'light-dark(#0f6a3b, #43cf89)',
  saved: 'light-dark(#8a5200, #f2b93b)',
});
/** Escuro nos dois temas, para o que tem imagem por trás ou passa por cima de tudo: histórias abertas, vídeos, avisos. */
const only = stylex.create({ dark: { colorScheme: 'dark' } });
export const night = [deckTheme, only.dark];

/** Contraste reforçado: textos secundários e contornos mais fortes. */
export const contrast = stylex.createTheme(c, {
  ink: 'light-dark(#000000, #ffffff)', second: 'light-dark(#152039, #ffffff)', muted: 'light-dark(#1c2b49, #e6e0e2)', faint: 'light-dark(#3a3336, #dcd6d7)', edge: 'light-dark(#8d898c, #8394ae)', rule: 'light-dark(#b5b1b3, #6b6264)', field: 'light-dark(#4b4548, #c9c1c3)', link: 'light-dark(#173a9e, #c3d2ff)', wash: 'light-dark(#ffffff, #000000)', paper: 'light-dark(#ffffff, #141112)',
});
