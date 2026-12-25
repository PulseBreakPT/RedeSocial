// Vídeo só de palavras: cada frase entra ao ritmo, sobre a cor escolhida.
import * as stylex from '@stylexjs/stylex';
import { useEffect, useRef, useState } from 'react';
import type { Words as Lines } from '../../core/types';
import { TRACKS } from '../lib/audio';
import { calm } from '../lib/util';
import { bp, font } from '../theme/tokens.stylex';
import { PAPERS } from '../ui/controls';
import { floor } from '../ui/floor';

const cut = stylex.keyframes({ '0%': { opacity: 0, scale: 1.08 }, '12%': { opacity: 1, scale: 1 }, '100%': { opacity: 1, scale: 1 } });
const rise = stylex.keyframes({ '0%': { opacity: 0, transform: 'translateY(42px)' }, '22%': { opacity: 1, transform: 'none' }, '88%': { opacity: 1, transform: 'none' }, '100%': { opacity: 0, transform: 'translateY(-26px)' } });
const echo = stylex.keyframes({ '0%': { opacity: 0, letterSpacing: '.12em', filter: 'blur(9px)' }, '30%': { opacity: 1, letterSpacing: '-.04em', filter: 'none' }, '100%': { opacity: 1, letterSpacing: '-.04em', filter: 'none' } });
const s = stylex.create({
  low: { minHeight: 0, padding: '9%' }, high: { alignContent: 'start', paddingTop: { default: 58, '@media (max-height: 700px)': 44 }, paddingRight: '20%' }, tiny: { fontSize: 'clamp(13px, 9.5cqi, 40px)' }, close: { fontSize: 'clamp(13px, 7.6cqi, 34px)' }, bare: { display: 'none' }, gif: { width: { default: 240, [bp.phone]: 216 }, maxWidth: '100%', aspectRatio: '3 / 2', borderRadius: 16, overflow: 'hidden' }, fluid: { width: '100%', borderRadius: 0 },
  stage: { position: 'relative', display: 'grid', alignContent: { default: 'center', [bp.short]: 'start' }, width: '100%', height: '100%', minHeight: 260, padding: { default: '11%', [bp.short]: '24px 8% 120px' }, overflow: 'hidden' },
  line: { fontFamily: font.big, fontWeight: 700, fontSize: { default: 'clamp(26px, 8cqi, 54px)', [bp.short]: 32 }, lineHeight: 1.1, letterSpacing: '-.04em', textWrap: 'balance', animationFillMode: 'both', animationTimingFunction: 'cubic-bezier(.2,.8,.2,1)' },
  corte: { animationName: cut }, subida: { animationName: rise }, eco: { animationName: echo }, beat: (ms: string) => ({ animationDuration: ms }), box: { containerType: 'inline-size', width: '100%', height: '100%' },
  dots: { position: 'absolute', left: '11%', right: '11%', bottom: 24, display: 'flex', gap: 4 }, dot: { flexGrow: 1, height: 3, borderRadius: 99, backgroundColor: 'currentColor', opacity: 0.3 }, on: { opacity: 1 },
});
/** Tempo de cada frase: 4 batidas da música, ou o que se demora a ler. */
export const beat = (music?: string) => (music && TRACKS[music] ? Math.max(1500, (60_000 / TRACKS[music]!.bpm) * 4) : 1900);
/** `small` serve em espaços apertados; `bare` tira a barra das frases. */
export function Words({ words, music, playing = true, onLoop, small, bare, high, every, at, begin = 0 }: { /** Frase em que ia, quando continua noutra janela. */ begin?: number; words: Lines; music?: string | undefined; playing?: boolean; onLoop?: () => void; small?: boolean; bare?: boolean; /** Encosta a frase ao topo, onde nada a tapa. */ high?: boolean; /** Milésimos por frase, em vez do ritmo da música. */ every?: number; /** Frase certa, quando é outra coisa a mandar no tempo. */ at?: number }) {
  const [own, setI] = useState(begin), ms = every ?? beat(music), n = words.lines.length, i = at === undefined ? own : at % n;
  useEffect(() => { if (!playing || at !== undefined) return; const k = setInterval(() => setI((x) => { if (x + 1 >= n) { onLoop?.(); return 0; } return x + 1; }), ms); return () => clearInterval(k); }, [playing, ms, n, onLoop, at === undefined]);
  // Palavra a palavra e aos saltos: mexe-se cada bocado à parte, o que uma animação de estilo não sabe fazer.
  const line = useRef<HTMLParagraphElement>(null), style = words.style, now = words.lines[i] ?? '';
  useEffect(() => {
    const el = line.current; if (!el?.animate || !playing || calm()) return;
    if (style === 'salto') el.animate([{ transform: 'translateY(60%) scale(.7)', opacity: 0 }, { transform: 'translateY(-7%) scale(1.05)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: Math.min(520, ms * 0.4), easing: 'ease-out' });
    if (style === 'palavra') { const all = [...el.children], step = Math.min(240, (ms * 0.6) / Math.max(1, all.length)); all.forEach((w, k) => w.animate([{ opacity: 0, transform: 'translateY(.4em)' }, { opacity: 1, transform: 'none' }], { duration: 220, delay: k * step, fill: 'backwards', easing: 'ease-out' })); }
  }, [i, style, playing, ms]);
  return <div data-frase={i} {...stylex.props(s.box)}><div data-mar="capa" style={floor(words.tone, small ? 1 : 2)} {...stylex.props(s.stage, PAPERS[words.tone] ?? PAPERS[0], small && s.low, high && s.high)}><span hidden>{words.lines.join('. ')}</span><p key={i} ref={line} aria-hidden {...stylex.props(s.line, !calm() && playing && style !== 'palavra' && style !== 'salto' && s[style], s.beat(`${ms}ms`), small && s.tiny, high && s.close)}>{style === 'palavra' ? now.split(' ').map((w, k) => <span key={k} style={{ display: 'inline-block', whiteSpace: 'pre' }}>{`${w} `}</span>) : now}</p><span aria-hidden {...stylex.props(s.dots, bare && s.bare)}>{words.lines.map((_, k) => <i key={k} {...stylex.props(s.dot, k <= i && s.on)} />)}</span></div></div>;
}
/** Um GIF de palavras: a mesma frase, mais depressa e sem som. */
export const Gif = ({ gif, fluid }: { gif: Lines; fluid?: boolean }) => <div role="img" aria-label={`GIF: ${gif.lines.join(' ')}`} {...stylex.props(s.gif, fluid && s.fluid)}><Words words={gif} every={calm() ? 2600 : 1050} small bare /></div>;
