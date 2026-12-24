import * as stylex from '@stylexjs/stylex';
import { c } from './tokens.stylex';

// Temas forçados pela pessoa. Sem escolha, os tokens seguem o sistema.
export const lightTheme = stylex.createTheme(c, {
  deck: '#1f1b1c', deck2: '#2f292b', deck3: '#473f42', wash: '#ffffff', act: '#1f1b1c', actHover: '#473f42', onAct: '#ffffff', paper: '#ffffff', inset: '#f6f6f8',
  hover: '#edeef0', edge: '#e0e1e4', rule: '#ebecee', field: '#8d898c', ink: '#1f1b1c', second: '#454042',
  muted: '#5f5a5d', faint: '#6e696c', solid: '#2a5bea', solidHover: '#1f49c8',
  link: '#2450d3', soft: '#e8eefe', like: '#d42a55', live: '#127a44', saved: '#a86400', danger: '#ad2f1c',
  rest: '0 1px 2px #1f1b1c0f', float: '0 2px 6px #1f1b1c12, 0 16px 40px -12px #1f1b1c33',
});

export const darkTheme = stylex.createTheme(c, {
  deck: '#1b1819', deck2: '#2a2526', deck3: '#433b3d', wash: '#131112', act: '#f7f4f4', actHover: '#dcd6d7', onAct: '#1b1819', paper: '#1d1a1b', inset: '#242021',
  hover: '#2d2829', edge: '#383233', rule: '#2c2728', field: '#8d8587', ink: '#f7f4f4', second: '#dcd6d7',
  muted: '#b5adaf', faint: '#a39b9d', solid: '#3a66f0', solidHover: '#2f57d8',
  link: '#9db5ff', soft: '#242c47', like: '#ff7393', live: '#43cf89', saved: '#f2b93b', danger: '#ffb09f',
  rest: '0 0 0 1px #383233', float: '0 12px 32px #0009',
});

/** Dentro da moldura as mesmas peças leem-se sobre grafite porque só mudam os valores. */
export const deckTheme = stylex.createTheme(c, {
  act: '#3a66f0', actHover: '#2f57d8', onAct: '#ffffff', paper: '#2f292b', inset: '#2f292b', hover: '#473f42', edge: '#473f42', rule: '#473f42', field: '#8d8587',
  ink: '#ffffff', second: '#e6e0e2', muted: '#bdb5b7', faint: '#a39b9d',
  solid: '#3a66f0', solidHover: '#2f57d8', link: '#9db5ff', soft: '#242c47', like: '#ff7393', live: '#43cf89', saved: '#f2b93b', danger: '#ffb09f', rest: 'none',
});

/** Contraste reforçado: textos secundários e contornos mais fortes. */
export const contrastLight = stylex.createTheme(c, { ink: '#000000', second: '#1f1b1c', muted: '#2f292b', faint: '#3a3336', edge: '#8d898c', rule: '#b5b1b3', field: '#4b4548', link: '#173a9e', wash: '#ffffff', deck2: '#38302f' });
export const contrastDark = stylex.createTheme(c, { ink: '#ffffff', second: '#ffffff', muted: '#e6e0e2', faint: '#dcd6d7', edge: '#8d8587', rule: '#6b6264', field: '#c9c1c3', link: '#c3d2ff', paper: '#141112', wash: '#000000' });
