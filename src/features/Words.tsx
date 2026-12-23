// Vídeo só de palavras: cada frase entra ao ritmo, sobre a cor escolhida.
import * as stylex from '@stylexjs/stylex';
import { useEffect, useState } from 'react';
import type { Words as Lines } from '../../core/types';
import { TRACKS } from '../lib/audio';
import { calm } from '../lib/util';
import { font } from '../theme/tokens.stylex';
import { PAPERS } from '../ui/controls';

const cut = stylex.keyframes({ '0%': { opacity: 0, scale: 1.08 }, '12%': { opacity: 1, scale: 1 }, '100%': { opacity: 1, scale: 1 } });
const rise = stylex.keyframes({ '0%': { opacity: 0, transform: 'translateY(42px)' }, '22%': { opacity: 1, transform: 'none' }, '88%': { opacity: 1, transform: 'none' }, '100%': { opacity: 0, transform: 'translateY(-26px)' } });
const echo = stylex.keyframes({ '0%': { opacity: 0, letterSpacing: '.12em', filter: 'blur(9px)' }, '30%': { opacity: 1, letterSpacing: '-.04em', filter: 'none' }, '100%': { opacity: 1, letterSpacing: '-.04em', filter: 'none' } });
const s = stylex.create({
  stage: { position: 'relative', display: 'grid', alignContent: 'center', width: '100%', height: '100%', minHeight: 260, padding: '11%', overflow: 'hidden' },
  line: { fontFamily: font.big, fontWeight: 800, fontSize: 'clamp(26px, 8cqi, 54px)', lineHeight: 1.12, letterSpacing: '-.04em', textWrap: 'balance', animationFillMode: 'both', animationTimingFunction: 'cubic-bezier(.2,.8,.2,1)' },
  corte: { animationName: cut }, subida: { animationName: rise }, eco: { animationName: echo }, beat: (ms: string) => ({ animationDuration: ms }), box: { containerType: 'inline-size', width: '100%', height: '100%' },
  dots: { position: 'absolute', left: '11%', right: '11%', bottom: 24, display: 'flex', gap: 5 }, dot: { flexGrow: 1, height: 3, borderRadius: 3, backgroundColor: 'currentColor', opacity: 0.3 }, on: { opacity: 1 },
});
/** Tempo de cada frase: 4 batidas da música, ou o que se demora a ler. */
export const beat = (music?: string) => (music && TRACKS[music] ? Math.max(1500, (60_000 / TRACKS[music]!.bpm) * 4) : 1900);
export function Words({ words, music, playing = true, onLoop }: { words: Lines; music?: string; playing?: boolean; onLoop?: () => void }) {
  const [i, setI] = useState(0), ms = beat(music), n = words.lines.length;
  useEffect(() => { if (!playing) return; const k = setInterval(() => setI((x) => { if (x + 1 >= n) { onLoop?.(); return 0; } return x + 1; }), ms); return () => clearInterval(k); }, [playing, ms, n, onLoop]);
  return <div {...stylex.props(s.box)}><div {...stylex.props(s.stage, PAPERS[words.tone] ?? PAPERS[0])}><span hidden>{words.lines.join('. ')}</span><p key={i} aria-hidden {...stylex.props(s.line, !calm() && playing && s[words.style], s.beat(`${ms}ms`))}>{words.lines[i] ?? ''}</p><span aria-hidden {...stylex.props(s.dots)}>{words.lines.map((_, k) => <i key={k} {...stylex.props(s.dot, k <= i && s.on)} />)}</span></div></div>;
}
