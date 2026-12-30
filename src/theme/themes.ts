import * as stylex from '@stylexjs/stylex';
import { c } from './tokens.stylex';

/** A moldura: preta com letras claras, botões brancos, e o azul do logótipo a dizer onde estás e o que é novo. Só leva o que difere da folha: o resto o createTheme repõe. */
export const deckTheme = stylex.createTheme(c, {
  solid: 'light-dark(#2a5cea, #7198ff)',
  solidHover: 'light-dark(#1f49c8, #a9bdff)',
  onSolid: 'light-dark(#ffffff, #141414)',
  paper: 'light-dark(#ffffff, #202022)',
  inset: 'light-dark(#f4f4f6, #242426)',
  hover: 'light-dark(#ededf0, #343438)',
  edge: 'light-dark(#d9d9dd, #3d3d41)',
  rule: 'light-dark(#d9d9dd, #343438)',
  field: 'light-dark(#808086, #939399)',
  second: 'light-dark(#333336, #ffffff)',
  muted: 'light-dark(#56565b, #cfcfd4)',
  faint: 'light-dark(#56565b, #c4c4c9)',
  link: 'light-dark(#2450d3, #a9bdff)',
  soft: 'light-dark(#ededf0, #242426)',
  live: 'light-dark(#0f6a3b, #5fe3a1)',
});
/** Escuro nos dois temas, para o que tem imagem por trás ou passa por cima de tudo: histórias abertas, vídeos, avisos. */
const only = stylex.create({ dark: { colorScheme: 'dark' } });
export const night = [deckTheme, only.dark];

/** Contraste reforçado: textos secundários e contornos mais fortes. */
export const contrast = stylex.createTheme(c, {
  ink: 'light-dark(#000000, #ffffff)', second: 'light-dark(#141414, #ffffff)', muted: 'light-dark(#262628, #e6e6e9)', faint: 'light-dark(#303033, #d9d9dd)', edge: 'light-dark(#808086, #939399)', rule: 'light-dark(#b4b4ba, #5f5f65)', field: 'light-dark(#434347, #cfcfd4)', link: 'light-dark(#173a9e, #c3d2ff)', wash: 'light-dark(#ffffff, #000000)', paper: 'light-dark(#ffffff, #0b0b0c)',
});
