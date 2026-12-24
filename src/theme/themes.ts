import * as stylex from '@stylexjs/stylex';
import { c } from './tokens.stylex';

/** Dentro da moldura as mesmas peças leem-se sobre grafite porque só mudam os valores. */
export const deckTheme = stylex.createTheme(c, {
  act: '#3a66f0', actHover: '#2f57d8', onAct: '#ffffff', paper: '#2f292b', inset: '#2f292b', hover: '#473f42', edge: '#473f42', rule: '#473f42', field: '#8d8587',
  ink: '#ffffff', second: '#e6e0e2', muted: '#bdb5b7', faint: '#a39b9d',
  solid: '#3a66f0', solidHover: '#2f57d8', link: '#9db5ff', soft: '#242c47', like: '#ff7393', live: '#43cf89', saved: '#f2b93b', danger: '#ffb09f',
});

/** Contraste reforçado: textos secundários e contornos mais fortes. */
export const contrast = stylex.createTheme(c, {
  ink: 'light-dark(#000000, #ffffff)', second: 'light-dark(#1f1b1c, #ffffff)', muted: 'light-dark(#2f292b, #e6e0e2)', faint: 'light-dark(#3a3336, #dcd6d7)', edge: 'light-dark(#8d898c, #8d8587)', rule: 'light-dark(#b5b1b3, #6b6264)', field: 'light-dark(#4b4548, #c9c1c3)', link: 'light-dark(#173a9e, #c3d2ff)', wash: 'light-dark(#ffffff, #000000)', deck2: 'light-dark(#38302f, #2a2526)', paper: 'light-dark(#ffffff, #141112)',
});
