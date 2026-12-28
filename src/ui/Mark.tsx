import { BRAND } from '../brand';

/** Os dois símbolos vivem no HTML de arranque, fora da raiz que o React substitui. */
export const Mark = ({ size = 36 }: { size?: number }) => (
  <svg data-marca width={size} height={size} viewBox="0 0 900 900" aria-hidden="true">
    <use href="#lusorae" />
  </svg>
);

export const Wordmark = () => (
  <svg width="3.78em" height=".83em" viewBox="0 0 3552 780" role="img" aria-label={BRAND} style={{ verticalAlign: '-.055em' }}>
    <use href="#lusorae-nome" />
  </svg>
);
