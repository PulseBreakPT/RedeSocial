// Como se mostra um texto de `textos.ts` ou de `ajuda.ts`: parágrafos, listas, quadros e ligações.
import * as stylex from '@stylexjs/stylex';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { bp, c } from '../theme/tokens.stylex';
import type { Block } from './textos';

const s = stylex.create({
  rows: { borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.edge }, row: { display: 'grid', gridTemplateColumns: { default: '236px minmax(0, 1fr)', [bp.phone]: 'minmax(0, 1fr)' }, gap: { default: 24, [bp.phone]: 4 }, paddingBlock: 14, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: c.edge }, term: { fontWeight: 700, lineHeight: 1.5 }, detail: { color: c.second, overflowWrap: 'anywhere' },
  a: { color: c.link, fontWeight: 600, textDecorationLine: 'underline', textUnderlineOffset: 3 }, missing: { paddingInline: 6, borderRadius: 6, backgroundColor: c.soft, color: c.link, fontWeight: 650 },
  list: { display: 'grid', gap: 8, paddingLeft: 18, listStyle: 'disc' },
});
const TOKEN = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)]+)\)|⟦(.+?)⟧/g;
/** Negrito, ligações e o que falta preencher. Os textos são nossos: não passa por aqui nada escrito por outros. */
export function rich(v: string): ReactNode[] {
  const out: ReactNode[] = []; let at = 0;
  for (const m of v.matchAll(TOKEN)) { out.push(v.slice(at, m.index)); at = m.index + m[0].length; const [, bold, name, to, gap] = m, key = m.index; out.push(bold ? <strong key={key}>{bold}</strong> : gap ? <mark key={key} {...stylex.props(s.missing)}>{gap}</mark> : to!.startsWith('/') ? <Link key={key} to={to!} {...stylex.props(s.a)}>{name}</Link> : <a key={key} href={to} {...(!to!.startsWith('mailto:') && { target: '_blank', rel: 'noreferrer' })} {...stylex.props(s.a)}>{name}</a>); }
  return [...out, v.slice(at)];
}
export const Part = ({ block: b }: { block: Block }) => typeof b === 'string' ? <p>{rich(b)}</p>
  : 'list' in b ? <ul {...stylex.props(s.list)}>{b.list.map((k) => <li key={k}>{rich(k)}</li>)}</ul>
    : <dl {...stylex.props(s.rows)}>{b.rows.map(([k, v]) => <div key={k} {...stylex.props(s.row)}><dt {...stylex.props(s.term)}>{k}</dt><dd {...stylex.props(s.detail)}>{rich(v)}</dd></div>)}</dl>;

