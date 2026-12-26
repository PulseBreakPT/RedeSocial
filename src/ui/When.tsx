// Datas e horas do próprio site. O navegador traria o calendário e o relógio do sistema, cada um à sua maneira.
import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { CalendarDays, Clock } from 'lucide-react';
import { lazy, Suspense, useRef, useState } from 'react';
import { locale, t } from '../lib/i18n';
import { Field, fieldStyle, Icon, inputStyle } from './controls';
import { Text } from './kit';
import type { Seat } from './Menu';
import './when.css';

const load = () => import('./WhenBox'), Box = lazy(() => load().then((m) => ({ default: m.WhenBox })));
export type Kind = 'dia' | 'hora' | 'momento';
const p2 = (n: number) => String(n).padStart(2, '0');
export const dayOf = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
/** O que está escolhido, dito como se diz: «26 de dezembro, 21:30». O ano só aparece quando não é este. */
export function inWords(value: string, now = new Date()) {
  const [day = '', hour = ''] = value.includes('T') ? value.split('T') : value.includes(':') ? ['', value] : [value], d = day ? new Date(`${day}T12:00`) : undefined;
  return [d && !Number.isNaN(+d) && d.toLocaleDateString(locale, { day: 'numeric', month: 'long', ...(d.getFullYear() !== now.getFullYear() && { year: 'numeric' }) }), hour.slice(0, 5)].filter(Boolean).join(', ');
}
export function When({ label, kind = 'momento', value, onChange, min, max, required, hint, style, bare }: { label: string; kind?: Kind; /** 2026-12-26, 21:30 ou as duas com um T no meio, na hora local. */ value: string; onChange: (v: string) => void; min?: string | undefined; max?: string | undefined; required?: boolean; hint?: string; style?: StyleXStyles; /** Só o botão, com a classe dada. */ bare?: string }) {
  const [at, setAt] = useState<Seat>(), button = useRef<HTMLButtonElement>(null), open = () => { const r = button.current!.getBoundingClientRect(); setAt({ x: r.left, y: r.top, w: r.width, h: r.height }); };
  const text = inWords(value), look = bare ? { className: bare } : stylex.props(inputStyle);
  const inner = <><button ref={button} type="button" aria-label={text ? `${label}: ${text}` : label} aria-haspopup="dialog" aria-expanded={!!at} data-vazio={text ? undefined : ''} onPointerEnter={() => void load()} onClick={open} {...look} className={`${look.className} q-campo`}><span>{text || (bare ? label : '')}</span><Icon as={kind === 'hora' ? Clock : CalendarDays} size={18} /></button>
    {required && <input className="q-falta" tabIndex={-1} aria-hidden required value={value} onChange={() => {}} onFocus={() => button.current?.focus()} />}
    {at && <Suspense fallback={null}><Box at={at} label={label} kind={kind} value={value} min={min} max={max} clear={!required} onPick={onChange} onClose={() => { setAt(undefined); button.current?.focus({ preventScroll: true }); }} /></Suspense>}</>;
  return bare ? <div className="q-so">{inner}</div> : <div data-campo {...stylex.props(fieldStyle, style)}><div className="flut"><span>{label}</span>{inner}</div>{hint && <Text as="span" kind="small">{hint}</Text>}</div>;
}
/** O dia em que se nasceu escreve-se: com oito algarismos chega-se lá mais depressa do que a folhear um calendário. */
export const written = (iso: string) => iso.split('-').reverse().join('/');
export function readDay(text: string) {
  const iso = /^(\d{4})-(\d\d)-(\d\d)$/.exec(text), own = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(text), [y, m, d] = iso ? iso.slice(1) : own ? [own[3], own[2], own[1]] : []; if (!y) return '';
  const at = new Date(`${y}-${m}-${d}T12:00`); return !Number.isNaN(+at) && at.getDate() === Number(d) && +at < Date.now() ? `${y}-${m}-${d}` : '';
}
export function BirthDay({ label, hint, value, onChange }: { label: string; hint?: string; value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value && written(value)), odd = text.length === 10 && !readDay(text);
  const type = (raw: string) => { const iso = readDay(raw), n = raw.replace(/\D/g, '').slice(0, 8), shown = iso ? written(iso) : [n.slice(0, 2), n.slice(2, 4), n.slice(4)].filter(Boolean).join('/'); setText(shown); onChange(readDay(shown)); };
  return <Field label={label} inputMode="numeric" autoComplete="off" placeholder={t('dd/mm/aaaa')} required pattern="\d\d/\d\d/\d{4}" title={t('Escreve o dia, o mês e o ano, por exemplo 05/10/1990.')} value={text} hint={odd ? t('Esse dia não existe no calendário.') : hint} onChange={(e) => type(e.target.value)} />;
}
