import * as stylex from '@stylexjs/stylex';
import { c } from '../theme/tokens.stylex';
import { Avatar, type FaceSize } from './controls';

type Face = { id: string; name: string; tone: number; photo?: string };
const MAX = 4, OVER = 0.3;
const s = stylex.create({
  row: { display: 'inline-flex', flexShrink: 0, paddingLeft: 2 },
  face: (over: number) => ({ borderRadius: '50%', marginLeft: over }),
  rest: (px: number) => ({ display: 'grid', placeItems: 'center', minWidth: px, height: px, marginLeft: -px * 0.3, paddingInline: px * 0.16, borderRadius: px, backgroundColor: c.edge, color: c.ink, fontSize: Math.max(11, Math.round(px * 0.36)), fontWeight: 700, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }),
  sheet: { boxShadow: `0 0 0 2px ${c.wash}` }, deck: { boxShadow: `0 0 0 2px ${c.deck}` }, solid: { boxShadow: `0 0 0 2px ${c.solid}` },
});
/** Caras sobrepostas: quem gostou, quem vai, quem já lá está. À quarta, o resto passa a número. Os nomes vão sempre escritos ao lado. */
export const Faces = ({ who, size = 24, of = who.length, on = 'sheet' }: { who: Face[]; size?: FaceSize; /** Quantas pessoas são ao todo, quando a lista vem cortada. */ of?: number; /** Fundo em que assentam. */ on?: 'sheet' | 'deck' | 'solid' }) => {
  const rest = who.length >= MAX ? of - MAX : 0;
  return who.length > 0 && <span aria-hidden {...stylex.props(s.row)}>{who.slice(0, MAX).map((p, i) => <span key={p.id} {...stylex.props(s.face(i ? -size * OVER : 0), s[on])}><Avatar who={p} size={size} /></span>)}{rest > 0 && <span data-resto {...stylex.props(s.rest(size), s[on])}>+{Math.min(rest, 99)}</span>}</span>;
};
