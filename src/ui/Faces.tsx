import * as stylex from '@stylexjs/stylex';
import { c } from '../theme/tokens.stylex';
import { Avatar } from './controls';

type Face = { id: string; name: string; tone: number; photo?: string };
const s = stylex.create({
  row: { display: 'inline-flex', flexShrink: 0, paddingLeft: 2 },
  face: (over: number) => ({ borderRadius: '50%', marginLeft: over }),
  sheet: { boxShadow: `0 0 0 2px ${c.wash}` }, deck: { boxShadow: `0 0 0 2px ${c.deck}` },
});
/** Caras sobrepostas: quem gostou, quem vai, quem já lá está. Os nomes vão sempre escritos ao lado. */
export const Faces = ({ who, size = 24, max = 3, deck }: { who: Face[]; size?: number; max?: number; deck?: boolean }) => who.length > 0 && <span aria-hidden {...stylex.props(s.row)}>{who.slice(0, max).map((p, i) => <span key={p.id} {...stylex.props(s.face(i ? -size * 0.16 : 0), deck ? s.deck : s.sheet)}><Avatar who={p} size={size} /></span>)}</span>;
