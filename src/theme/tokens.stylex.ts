import * as stylex from '@stylexjs/stylex';

// A estrutura vem do sistema visual do WoobzY. Os neutros levam uma ponta do azul da marca, para o cinzento e o azul serem da mesma família.
// A cor é rara e cada uma quer dizer uma só coisa, em todo o site:
//   azul  (solid, link, soft)  o que está escolhido, ativo ou é novo para ti
//   azul  (act)                os botões principais; os secundários são cinzentos
//   rosa  (like)               um gosto
//   verde (live)               está online
//   âmbar (saved)              guardado
//   verde (yes)                ações positivas: aceitar, confirmar, guardar, juntar-me
//   vermelho (no, danger)      erro, ou dizer que não: recusar, apagar, tirar, terminar
// Se um elemento não diz nenhuma destas coisas, fica neutro.
// Cada token traz os dois temas e quem decide é o color-scheme da página (prefs.ts). Não usar aqui
// prefers-color-scheme: dentro de um createTheme o StyleX repõe estes valores de origem, e a moldura
// passaria a seguir o sistema mesmo quando a pessoa escolheu o outro tema.

export const bp = stylex.defineConsts({
  phone: '@media (max-width: 640px)',
  compact: '@media (max-width: 760px)',
  medium: '@media (max-width: 1080px)',
  /** Ecrãs grandes, com lugar para duas colunas ao lado do feed. */
  huge: '@media (min-width: 1700px)',
  /** Telemóvel deitado: há largura, falta altura. */
  short: '@media (max-height: 500px)',
});

export const c = stylex.defineVars({
  deck: 'light-dark(#ffffff, #050609)',
  deck2: 'light-dark(#f3f5fa, #101217)',
  deck3: 'light-dark(#d6dae3, #282c35)',
  wash: 'light-dark(#ffffff, #020304)',
  paper: 'light-dark(#ffffff, #0b0d13)',
  inset: 'light-dark(#f5f8fc, #11141b)',
  hover: 'light-dark(#eef1f8, #1b1f28)',
  edge: 'light-dark(#e4e8ee, #272b35)',
  rule: 'light-dark(#eaeef5, #191d25)',
  field: 'light-dark(#7f8593, #8b91a0)',
  ink: 'light-dark(#14171f, #eff1f6)',
  second: 'light-dark(#383d49, #dfe2ea)',
  muted: 'light-dark(#565b68, #c0c5d1)',
  faint: 'light-dark(#636876, #b0b6c3)',
  solid: 'light-dark(#2a5cea, #2a5cea)',
  solidHover: 'light-dark(#1f49c8, #2f57d8)',
  onSolid: '#ffffff',
  act: 'light-dark(#2a5cea, #2a5cea)',
  actHover: 'light-dark(#1f49c8, #2f57d8)',
  onAct: '#ffffff',
  link: 'light-dark(#2a5cea, #a0b6f6)',
  soft: 'light-dark(#f0f4fe, #171e32)',
  like: 'light-dark(#d42a55, #ff7393)',
  live: 'light-dark(#127a44, #43cf89)',
  saved: 'light-dark(#a86400, #f2b93b)',
  danger: 'light-dark(#bc001d, #ffb09f)',
  float: '0 1px 2px light-dark(#14171f14, #0006), 0 8px 20px -6px light-dark(#14171f1f, #0008), 0 28px 56px -20px light-dark(#14171f38, #000a)',
});

// Os botões que dizem sim e não. A mesma luz, saturação e contraste do azul (`solid`), só com outro tom; no verde é o máximo que o ecrã mostra.
export const say = stylex.defineConsts({
  yes: 'light-dark(#01702f, #017a35)', yesHover: 'light-dark(#015c26, #01692c)', no: 'light-dark(#d30022, #db2630)', noHover: 'light-dark(#af011b, #c41525)', noSoft: 'light-dark(#fef1ef, #331b19)',
});

export const font = stylex.defineConsts({
  body: '"DM Sans", system-ui, sans-serif',
  big: 'Manrope, "DM Sans", system-ui, sans-serif',
  figures: 'Manrope, "DM Sans", system-ui, sans-serif',
});

export const ease = stylex.defineConsts({ out: 'cubic-bezier(.3,.3,.1,1)', spring: 'cubic-bezier(.3,.3,.1,1)' });
