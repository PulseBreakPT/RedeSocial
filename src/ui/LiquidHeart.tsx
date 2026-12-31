// Coração que se enche como um líquido, com uma onda à superfície, e se esvazia ao retirar o gosto.
import * as stylex from '@stylexjs/stylex';
import { useId } from 'react';

const HEART = 'M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5';
const s = stylex.create({
  level: { transform: 'translateY(26px)', transitionProperty: 'transform', transitionDuration: '460ms', transitionTimingFunction: 'ease-in' },
  full: { transform: 'translateY(-4px)', transitionDuration: '640ms', transitionTimingFunction: 'cubic-bezier(.3,.3,.1,1)' },
  wave: { transform: 'translateX(0)', transitionProperty: 'transform', transitionDuration: '900ms', transitionTimingFunction: 'ease-out' },
  drift: { transform: 'translateX(24px)' },
});
export function LiquidHeart({ on, size = 19 }: { on: boolean; size?: number }) {
  const id = useId();
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
      <clipPath id={id}><path d={HEART} /></clipPath>
      <g clipPath={`url(#${id})`} fill="currentColor" stroke="none"><g data-liquido {...stylex.props(s.level, on && s.full)}><path d="M-24 2q6-4 12 0t12 0 12 0 12 0 12 0 12 0V32H-24Z" {...stylex.props(s.wave, on && s.drift)} /></g></g>
      <path d={HEART} />
    </svg>
  );
}
