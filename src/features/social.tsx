// Peças que põem as pessoas à frente: caras em fila, o que une duas pessoas, o que falta para um encontro e a semana à vista.
import * as stylex from '@stylexjs/stylex';
import { ChevronRight, MessageCircle } from 'lucide-react';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import type { Person } from '../../core/types';
import { useGet, useMe } from '../api/queries';
import { locale, t } from '../lib/i18n';
import { firstName, plural } from '../lib/util';
import { Avatar, Card, Go, Heading, Icon, PAPERS } from '../ui/controls';
import { floor } from '../ui/floor';
import { Pad } from '../ui/kit';
import { INK } from './ink';
import { useOpenChat } from './people';
import './plus.css';

/** O chão de cada tom, para o que é só capa. */
export const paper = (tone: number, ground: number, scale = 1.4) => ({ 'data-mar': 'capa', style: floor(ground, scale) as CSSProperties, paper: stylex.props(PAPERS[tone % PAPERS.length] ?? PAPERS[0]).className ?? '' });
/** Caras em fila. Quem deixou uma nota tem-na por cima; com `talk`, fala-se com a pessoa logo dali. */
export function FaceRail({ title, action, people, say, talk, gold }: { title: string; action?: ReactNode; people: Person[]; say?: (p: Person) => string | undefined; talk?: boolean; /** Os amigos próximos, a dourado. */ gold?: boolean }) {
  const chat = useOpenChat(), notes = talk && people.some((p) => p.note);
  return people.length ? <Card label={title}><Pad><Heading action={action}>{title}</Heading></Pad><ul className="x-fila" style={INK} data-notas={notes || undefined} data-ouro={gold || undefined}>{people.map((p) => { const word = say?.(p); return <li key={p.id}>{notes && p.note && <span className="x-dito">{p.note.text}</span>}<Go to={`/perfil/${p.handle}`} aria-label={p.name}><Avatar who={p} size={64} presence /><b>{firstName(p.name)}</b>{word && <small>{word}</small>}</Go>{talk && <button type="button" aria-label={t('Mensagem a {name}', { name: p.name })} onClick={() => void chat(p.id)}><Icon as={MessageCircle} size={18} /></button>}</li>; })}</ul></Card> : null;
}
/** Há quanto tempo, em anos, meses ou dias, e quando se faz a próxima conta redonda. */
export function howLong(since: number, now = Date.now()) {
  const a = new Date(since), b = new Date(now), months = Math.max(0, (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() - (b.getDate() < a.getDate() ? 1 : 0)), years = Math.floor(months / 12), days = Math.max(0, Math.floor((now - since) / 864e5));
  const next = new Date(a); next.setFullYear(a.getFullYear() + years + 1);
  return { text: years ? [plural(years, 'ano', 'anos'), months % 12 && plural(months % 12, 'mês', 'meses')].filter(Boolean).join(` ${t('e')} `) : months ? plural(months, 'mês', 'meses') : days ? plural(days, 'dia', 'dias') : t('Desde hoje'), left: Math.ceil((+next - now) / 864e5), turn: years + 1 };
}
/** No perfil de um amigo: o que já vos une, e o caminho para a página dos dois. */
export function Bond({ who }: { who: Person & { mutual?: number } }) {
  const me = useMe(), { data } = useGet('getPeople'), since = data?.find((p) => p.id === who.id)?.since;
  return <Go to={`/nos/${who.id}`} className="x-laco" ground={INK}><span className="x-dois"><Avatar who={me} size={40} /><Avatar who={who} size={40} /></span><span><b>{t('Tu e {name}', { name: firstName(who.name) })}</b><small>{[since && t('Amigos desde {when}', { when: new Date(since).toLocaleDateString(locale, { month: 'long', year: 'numeric' }) }), !!who.mutual && plural(who.mutual, 'amigo em comum', 'amigos em comum')].filter(Boolean).join(' · ') || t('O que foram deixando um ao outro')}</small></span><Icon as={ChevronRight} size={18} /></Go>;
}
/** Quanto falta, sempre certo enquanto se olha. */
export function Until({ at }: { at: number }) {
  const [now, setNow] = useState(Date.now); useEffect(() => { const k = setInterval(() => setNow(Date.now()), 20_000); return () => clearInterval(k); }, []);
  const left = Math.ceil((at - now) / 6e4); if (left <= 0) return null;
  const parts: [number, string, string][] = [[Math.floor(left / 1440), 'dia', 'dias'], [Math.floor(left / 60) % 24, 'hora', 'horas'], [left % 60, 'minuto', 'minutos']];
  return <div className="x-falta" style={INK} role="timer" aria-label={t('Quanto falta')}>{parts.filter(([n], i) => i > 0 || n > 0).map(([n, one, many]) => <span key={one}><b>{String(n).padStart(2, '0')}</b><small>{t(n === 1 ? one : many)}</small></span>)}</div>;
}
export const dayKey = (at: number) => { const d = new Date(at); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
/** As próximas duas semanas: um ponto em cada dia que tem coisa marcada. Tocar num dia mostra só esse. */
export function Fortnight({ days, value, onChange }: { days: number[]; value: string; onChange: (key: string) => void }) {
  const has = new Set(days.map(dayKey)), first = new Date(); first.setHours(12, 0, 0, 0);
  return <div className="x-semana" style={INK} role="group" aria-label={t('Os próximos dias')}>{Array.from({ length: 14 }, (_, i) => { const d = new Date(first); d.setDate(d.getDate() + i); const key = dayKey(+d), busy = has.has(key); return <button key={key} type="button" aria-pressed={value === key} data-ha={busy || undefined} aria-label={`${d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}${busy ? `, ${t('há encontros')}` : ''}`} onClick={() => onChange(value === key ? '' : key)}><small>{i ? d.toLocaleDateString(locale, { weekday: 'short' }).replace('.', '').slice(0, 3) : t('Hoje')}</small><b>{d.getDate()}</b><i /></button>; })}</div>;
}
