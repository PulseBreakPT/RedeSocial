import {localState} from '../lib/workspaceStorage';
// Motivos verdadeiros para voltar: o que a nossa gente fez entretanto e as conversas que ficaram a meio.
import { X } from 'lucide-react';
import { useState } from 'react';
import type { Missed } from '../../core/types';
import { useDo, useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { ago, clip, firstName, fullDate, plural } from '../lib/util';
import { Avatar, Card, GoButton, Heading, hideOnPhone, IconButton } from '../ui/controls';
import { Pad, Row, Stack } from '../ui/kit';

const KEY = 'largo:volta', was = () => { try { return Number((import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage).getItem(KEY)); } catch { return 0; } };
const names = (m: Missed) => { const [a, b] = m.who.map((p) => firstName(p.name)); return !b ? a! : m.n > 2 && m.kind === 'respostas' ? t('{a}, {b} e mais {n}', { a: a!, b, n: m.n - 2 }) : t('{a} e {b}', { a: a!, b }); };
function say(m: Missed): [string, string] {
  if (m.kind === 'respostas') return [m.n > 1 ? t('{name} responderam-te', { name: names(m) }) : t('{name} respondeu-te', { name: names(m) }), clip(m.text, 90)];
  if (m.kind === 'anos') return [t('{name} fez anos', { name: names(m) }), t('Ainda vais a tempo de dar os parabéns')];
  if (m.kind === 'encontro') return [t('{name} marcou {what}', { name: names(m), what: m.text }), fullDate(m.at)];
  if (m.kind === 'grupo') return [m.text, plural(m.n, 'publicação nova', 'publicações novas')];
  return [m.who[0]!.name, clip(m.text, 110)];
}
export function Return() {
  const { data } = useGet('getReturn'), [off, setOff] = useState(was), done = useDo('leaveTalk'); if (!data) return null;
  const news = data.from && data.from !== off ? data.missed : [], open = data.open; if (!news.length && !open.length) return null;
  return <Card label={t('Para retomares')}><Pad><Stack gap={12}>
    {news.length > 0 && <section aria-label={t('Desde a tua última visita')}><Heading small action={<IconButton label={t('Já vi')} icon={X} size={18} onClick={() => { setOff(data.from!); try { (import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage).setItem(KEY, String(data.from)); } catch { /* só nesta página */ } }} />}>{t('Desde a tua última visita')} · {plural(news.reduce((n, m) => n + m.n, 0), 'novidade', 'novidades')}</Heading><ul>{news.map((m) => { const [title, sub] = say(m); return <Row key={m.kind + m.id} flat lead={<Avatar who={m.who[0]!} size={48} />} title={title} sub={sub} to={m.href} />; })}</ul></section>}
    {open.length > 0 && <section aria-label={t('Conversas a meio')}><Heading small>{t('Conversas a meio')}</Heading><ul>{open.map((k) => <Row key={k.id} flat lead={<Avatar who={k.person} size={48} />} title={k.ask ? t('{name} perguntou-te', { name: firstName(k.person.name) }) : t('{name} respondeu-te', { name: firstName(k.person.name) })} sub={`${ago(k.at).replaceAll(' ', '\u00a0')}: ${clip(k.text, 90)}`} to={k.href}><GoButton small to={k.href} style={hideOnPhone}>{t('Responder')}</GoButton><IconButton label={t('Tirar daqui a conversa com {name}', { name: k.person.name })} icon={X} size={18} onClick={() => done.mutate({ id: k.id })} /></Row>)}</ul></section>}
  </Stack></Pad></Card>;
}
