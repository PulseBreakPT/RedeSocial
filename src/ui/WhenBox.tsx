// O calendário e as horas que se abrem a partir de um campo. Fora do arranque.
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { locale, t } from '../lib/i18n';
import { Icon } from './controls';
import { Drop } from './Drop';
import type { Seat } from './Menu';
import { dayOf, inWords, type Kind } from './When';

const ROW = 40, noon = (day: string) => new Date(`${day}T12:00`), shift = (day: string, n: number) => { const d = noon(day); d.setDate(d.getDate() + n); return dayOf(d); };
const month = (day: string, n: number) => { const d = noon(day), at = new Date(d.getFullYear(), d.getMonth() + n, 1, 12), last = new Date(at.getFullYear(), at.getMonth() + 1, 0).getDate(); at.setDate(Math.min(d.getDate(), last)); return dayOf(at); };
const WEEK = Array.from({ length: 7 }, (_, k) => new Date(2024, 0, 1 + k, 12)), name = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString(locale, o);
/** Horas ou minutos numa roda: desliza-se, toca-se ou usam-se as setas. */
function Wheel({ label, list, value, onPick }: { label: string; list: string[]; value: string; onPick: (v: string) => void }) {
  const box = useRef<HTMLDivElement>(null), wait = useRef<ReturnType<typeof setTimeout>>(undefined), i = Math.max(0, list.indexOf(value));
  // Só depois de a folha se mostrar é que a roda tem altura para deslizar.
  useEffect(() => { const soon = requestAnimationFrame(() => { if (box.current) box.current.scrollTop = i * ROW; }); return () => { cancelAnimationFrame(soon); clearTimeout(wait.current); }; }, []);
  const to = (n: number) => { const k = Math.max(0, Math.min(list.length - 1, n)); onPick(list[k]!); box.current?.scrollTo?.({ top: k * ROW, behavior: 'smooth' }); };
  const keys = (e: KeyboardEvent) => { const d = { ArrowUp: -1, ArrowDown: 1, PageUp: -3, PageDown: 3, Home: -99, End: 99 }[e.key]; if (d) { e.preventDefault(); to(i + d); } };
  return <div ref={box} data-roda="" className="q-roda" role="spinbutton" tabIndex={0} aria-label={label} aria-valuenow={Number(value)} aria-valuetext={value} aria-valuemin={0} aria-valuemax={Number(list.at(-1))} onKeyDown={keys} onScroll={(e) => { const el = e.currentTarget; clearTimeout(wait.current); wait.current = setTimeout(() => { const v = list[Math.round(el.scrollTop / ROW)]; if (v) onPick(v); }, 90); }}>{list.map((v, n) => <span key={v} data-on={v === value || undefined} onClick={() => to(n)}>{v}</span>)}</div>;
}
export function WhenBox({ at, label, kind, value, min = '', max = '', clear, onPick, onClose }: { at: Seat; label: string; kind: Kind; value: string; min?: string | undefined; max?: string | undefined; clear: boolean; onPick: (v: string) => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null), low = min.slice(0, 10), high = max.slice(0, 10), today = dayOf(new Date()), fits = (d: string) => (!low || d >= low) && (!high || d <= high), dated = kind !== 'hora', timed = kind !== 'dia';
  const [day, setDay] = useState(() => (dated && value ? value.slice(0, 10) : '')), [near, setNear] = useState(() => (day || (fits(today) ? today : low && today < low ? low : high))), [months, setMonths] = useState(false), moved = useRef(false);
  // Sem hora escolhida, propõe a próxima hora certa.
  const [hour, setHour] = useState(() => value.slice(kind === 'hora' ? 0 : 11).slice(0, 2) || String((new Date().getHours() + 1) % 24).padStart(2, '0')), [minute, setMinute] = useState(() => value.slice(kind === 'hora' ? 3 : 14).slice(0, 2) || '00');
  const minutes = [...new Set([...Array.from({ length: 12 }, (_, k) => String(k * 5).padStart(2, '0')), minute])].sort(), now = kind === 'hora' ? `${hour}:${minute}` : `${day || near}T${hour}:${minute}`, early = kind === 'momento' && !!min && now < min.slice(0, 16), late = kind === 'momento' && !!max && now > max.slice(0, 16);
  useEffect(() => { if (moved.current) box.current?.querySelector<HTMLElement>(`[data-dia="${near}"]`)?.focus({ preventScroll: true }); moved.current = false; }, [near]);
  const d = noon(near), first = new Date(d.getFullYear(), d.getMonth(), 1, 12), lead = (first.getDay() + 6) % 7, days = Array.from({ length: new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() }, (_, k) => shift(dayOf(first), k));
  const back = months ? `${d.getFullYear() - 1}-12-31` : shift(dayOf(first), -1), next = months ? `${d.getFullYear() + 1}-01-01` : shift(days.at(-1)!, 1), turn = (n: number) => setNear((k) => { const to = month(k, months ? n * 12 : n); return fits(to) ? to : n < 0 ? low : high; });
  const go = (close: () => void, v: string) => { onPick(v); close(); }, quick = dated ? [[t('Hoje'), today], [t('Amanhã'), shift(today, 1)], [t('Daqui a uma semana'), shift(today, 7)]].filter(([, k]) => fits(k!) && (low >= today || timed || k === today)) as [string, string][] : [];
  const choose = (close: () => void, k: string) => { if (!timed) return go(close, k); setDay(k); setNear(k); };
  const keys = (e: KeyboardEvent) => { const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], m = { PageUp: -1, PageDown: 1 }[e.key]; if (!n && !m) return; e.preventDefault(); const to = n ? shift(near, n) : month(near, m!); if (fits(to)) { moved.current = true; setNear(to); } };
  return <Drop tall at={at} label={label} role="dialog" box={box} onClose={onClose}>{(close) => <div className="q-caixa">
    <div className="q-topo"><small>{label}</small><b aria-live="polite">{timed ? inWords(now) : value ? inWords(value) : t('Escolhe um dia')}</b></div>
    {dated && <>
      {quick.length > 1 && <div className="q-ja">{quick.map(([k, v]) => <button key={v} type="button" aria-pressed={v === day} onClick={() => choose(close, v)}>{k}</button>)}</div>}
      <div className="q-mes"><button type="button" aria-label={months ? t('Ano anterior') : t('Mês anterior')} disabled={!!low && back < low} onClick={() => turn(-1)}><Icon as={ChevronLeft} size={20} /></button><button type="button" aria-expanded={months} aria-label={t('Escolher o mês')} onClick={() => setMonths(!months)}>{months ? d.getFullYear() : name(d, { month: 'long', year: 'numeric' })}<Icon as={ChevronDown} size={16} /></button><button type="button" aria-label={months ? t('Ano seguinte') : t('Mês seguinte')} disabled={!!high && next > high} onClick={() => turn(1)}><Icon as={ChevronRight} size={20} /></button></div>
      {months ? <div className="q-meses">{Array.from({ length: 12 }, (_, k) => { const a = dayOf(new Date(d.getFullYear(), k, 1, 12)), z = dayOf(new Date(d.getFullYear(), k + 1, 0, 12)), off = (!!low && z < low) || (!!high && a > high); return <button key={k} type="button" disabled={off} aria-pressed={k === d.getMonth()} onClick={() => { const to = month(near, k - d.getMonth()); setNear(fits(to) ? to : low && to < low ? low : high); setMonths(false); }}>{name(noon(a), { month: 'long' })}</button>; })}</div>
        : <div className="q-dias" role="grid" aria-label={name(d, { month: 'long', year: 'numeric' })} onKeyDown={keys}>{WEEK.map((k) => <abbr key={k.getDay()} title={name(k, { weekday: 'long' })}>{name(k, { weekday: 'narrow' })}</abbr>)}{days.map((k, n) => <button key={k} type="button" data-dia={k} data-hoje={k === today || undefined} aria-label={name(noon(k), { weekday: 'long', day: 'numeric', month: 'long' })} aria-pressed={k === day} disabled={!fits(k)} tabIndex={k === near ? 0 : -1} style={n ? undefined : { gridColumnStart: lead + 1 }} onClick={() => choose(close, k)}>{n + 1}</button>)}</div>}
    </>}
    {timed && <div className="q-horas"><Wheel label={t('Horas')} list={Array.from({ length: 24 }, (_, k) => String(k).padStart(2, '0'))} value={hour} onPick={setHour} /><b aria-hidden>:</b><Wheel label={t('Minutos')} list={minutes} value={minute} onPick={setMinute} /></div>}
    {(early || late) && <p role="status">{early ? t('Escolhe uma hora mais à frente.') : t('Escolhe uma data mais perto.')}</p>}
    {(timed || clear && !!value) && <div className="q-pe">{clear && !!value && <button type="button" onClick={() => go(close, '')}>{t('Tirar')}</button>}{timed && <button type="button" data-sim="" disabled={early || late} onClick={() => go(close, now)}>{t('Escolher')}</button>}</div>}
  </div>}</Drop>;
}
