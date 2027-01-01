import * as stylex from '@stylexjs/stylex';
import { c } from './tokens.stylex';

/** A moldura segue o tema: branca de dia, quase preta à noite. Só leva o que difere da folha: o resto o createTheme repõe. */
export const deckTheme = stylex.createTheme(c, {
  paper: 'light-dark(#ffffff, #23262f)',
  inset: 'light-dark(#f4f6f9, #23262f)',
  hover: 'light-dark(#e4e8ef, #3b3f4b)',
  edge: 'light-dark(#d5dae4, #3b3f4b)',
  rule: 'light-dark(#d5dae4, #3b3f4b)',
  field: 'light-dark(#737987, #8b91a0)',
  ink: 'light-dark(#14171f, #f8f9fc)',
  muted: 'light-dark(#565b68, #c4c9d4)',
  faint: 'light-dark(#565b68, #b0b6c3)',
  soft: 'light-dark(#e6edff, #1f2944)',
  live: 'light-dark(#0f6a3b, #43cf89)',
  saved: 'light-dark(#8a5200, #f2b93b)',
});
/** Escuro nos dois temas, para o que tem imagem por trás ou passa por cima de tudo: histórias abertas, vídeos, avisos. */
const only = stylex.create({ dark: { colorScheme: 'dark' } });
export const night = [deckTheme, only.dark];

/** A peça que flutua: o menu líquido e tudo o que nasce dele. Branca de dia; à noite, um degrau mais clara do que os cartões. */
const water = stylex.createTheme(c, { paper: 'light-dark(#ffffff, #1b1e27)', wash: 'light-dark(#ffffff, #1b1e27)', inset: 'light-dark(#f0f4fa, #272b36)', hover: 'light-dark(#e4eaf4, #343947)', edge: 'light-dark(#d5dce8, #434957)', rule: 'light-dark(#e3e8f0, #313541)' });
export const liquid = water;
/** A mesma peça por cima de uma história, de um vídeo ou de uma chamada. */
export const liquidNight = [water, only.dark];

/** Contraste reforçado: textos secundários e contornos mais fortes. */
export const contrast = stylex.createTheme(c, {
  ink: 'light-dark(#000000, #ffffff)', second: 'light-dark(#14171f, #f8f9fc)', muted: 'light-dark(#292929, #e1e1e1)', faint: 'light-dark(#343434, #d7d7d7)', edge: 'light-dark(#888888, #939393)', rule: 'light-dark(#b2b2b2, #646464)', field: 'light-dark(#464646, #c3c3c3)', link: 'light-dark(#173a9e, #c3d2ff)', wash: 'light-dark(#ffffff, #000000)', paper: 'light-dark(#ffffff, #111111)',
});
