import * as stylex from '@stylexjs/stylex';
import { Fragment } from 'react';
import { fold } from '../../core/text';
import { c } from '../theme/tokens.stylex';
import { Go } from './controls';
import { wary } from './wary';
const s = stylex.create({ link: { color: c.link, fontWeight: 600, textDecorationLine: { default: 'none', ':hover': 'underline' }, overflowWrap: 'anywhere' }, own: { color: 'inherit', textDecorationLine: 'underline' }, all: { fontWeight: 700 } });
/** @nomes, #etiquetas e endereços passam a ligações. */
export function Rich({ text, inherit }: { text: string; inherit?: boolean }) {
  const look = [s.link, inherit && s.own];
  return text.split(/(https?:\/\/[^\s<>"]+|@[a-z0-9_.]{3,20}|#[\p{L}\p{N}_]{2,40})/giu).map((p, i) => {
    if (!(i % 2)) return <Fragment key={i}>{p}</Fragment>;
    if (p[0] === '@') { const h = p.slice(1).toLowerCase().replace(/\.+$/, ''); if (h === 'todos') return <strong key={i} {...stylex.props(!inherit && s.link, s.all)}>{p}</strong>; return <Fragment key={i}><Go to={`/perfil/${h}`} style={look}>{p.slice(0, h.length + 1)}</Go>{p.slice(h.length + 1)}</Fragment>; }
    if (p[0] === '#') return <Go key={i} to={`/etiqueta/${encodeURIComponent(fold(p.slice(1)))}`} style={look}>{p}</Go>;
    const url = p.replace(/[.,;:!?)]+$/, ''); return <Fragment key={i}><a href={url} target="_blank" rel="noopener noreferrer nofollow" {...wary(url)} {...stylex.props(look)}>{url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60)}</a>{p.slice(url.length)}</Fragment>;
  });
}
