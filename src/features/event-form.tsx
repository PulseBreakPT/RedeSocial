import { Swatches } from '../ui/Swatches';
import { When } from '../ui/When';
import { CalendarPlus, Camera, ChevronDown, ListPlus, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { holiday } from '../../core/sinais';
import type { EventView, Every } from '../../core/types';
import type { In } from '../api/backend';
import { useDo } from '../api/queries';
import { locale, t } from '../lib/i18n';
import { EVERY } from './gather';
import { clock, toLocal } from '../lib/util';
import { Area, Button, Field, IconButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { INK } from './ink';
import './janelas.css';
import { paper } from './paper';
import { Line, Select, Stack, Text, Wrong } from '../ui/kit';
import { Words } from '../ui/WordsField';
import { pick, send } from '../lib/media';
import { Photo } from '../ui/media';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';

export const openEventForm = (o: { /** Abre já a propor outros dias. */ later?: boolean; event?: EventView; /** Mudar só esta data de um encontro que se repete. */ only?: boolean; /** Começar a partir de outro. */ from?: EventView; /** O dia e o nome já combinados numa conversa. */ start?: number; name?: string; group?: { id: string; name: string } | undefined; done?: (id: string) => void }) => show((close) => <EventForm {...o} onClose={close} />);
/** A linha seguinte do programa começa uma hora depois da anterior. */
const after = (last: string | undefined, first: string) => (last ? `${String((Number(last.slice(0, 2)) + 1) % 24).padStart(2, '0')}${last.slice(2)}` : first);
/** Um dia de calendário mantém a hora mostrada, mesmo que o dia tenha 23 ou 25 horas. */
const calendarShift = (value: string, days: number) => {
  const date = new Date(`${value.slice(0, 10)}T12:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return `${date.toISOString().slice(0, 10)}${value.slice(10)}`;
};
type Occurrence = '' | 'primeira' | 'segunda';
/** Só as horas que correspondem exatamente ao relógio local podem ser marcadas. */
const eventCandidates = (value: string) => {
  const at = +new Date(value);
  if (!Number.isFinite(at) || toLocal(at) !== value) return [];
  const offset = new Date(at).getTimezoneOffset();
  // Na mudança de hora, são possíveis dois instantes para os mesmos algarismos.
  const candidates = [at, ...[-1, 1].map((n) => at + (new Date(at + n * 864e5).getTimezoneOffset() - offset) * 60000)];
  return [...new Set(candidates.filter((k) => toLocal(k) === value))].sort((a, b) => a - b);
};
const sameMoment = (value: string, original?: number) => original !== undefined && toLocal(original) === value;
const needsOccurrence = (value: string, original?: number) => !sameMoment(value, original) && eventCandidates(value).length > 1;
/** Ao editar, conserva o instante original, incluindo a segunda ocorrência de uma hora repetida. */
const eventMoment = (value: string, original?: number, pick: Occurrence = '') => {
  if (sameMoment(value, original)) return original!;
  const candidates = eventCandidates(value);
  // Date avançaria uma hora inexistente ou escolheria a primeira hora repetida automaticamente.
  return candidates.length > 1 ? pick === 'primeira' ? candidates[0]! : pick === 'segunda' ? candidates.at(-1)! : NaN : candidates[0] ?? NaN;
};
function EventForm({ event: e, from, only, later, start, name, group, done, onClose }: { start?: number; name?: string; only?: boolean; from?: EventView; later?: boolean; event?: EventView; group?: { id: string; name: string } | undefined; done?: (id: string) => void; onClose: () => void }) {
  const [busy, setBusy] = useState(false), soon = new Date(); soon.setDate(soon.getDate() + 7); soon.setHours(18, 0, 0, 0); const g = group ?? e?.group, soonLocal = toLocal(+soon), postponed = later && e ? calendarShift(toLocal(e.at), 7) : '', first = later ? (postponed > soonLocal ? postponed : soonLocal) : (e?.at ?? start) ? toLocal((e?.at ?? start)!) : soonLocal, [f, setF] = useState({ name: (e ?? from)?.name ?? name ?? '', about: (e ?? from)?.about ?? '', cover: e?.cover ?? '', plan: (e ?? from)?.plan ?? [], at: first, until: e?.until && !later ? toLocal(e.until) : '', minimum:String((e ?? from)?.minimum ?? ''), access:(e ?? from)?.access ?? '', rain:(e ?? from)?.rain ?? '', place: (e ?? from)?.place ?? '', url: (e ?? from)?.url ?? '', tone: (e ?? from)?.tone ?? 0, audience: ((e ?? from)?.audience ?? (g ? 'grupo' : 'amigos')) as In<'saveEvent'>['audience'], more: later ? [calendarShift(first, 1)] : (e?.days ?? []).slice(1).map((d) => toLocal(d.at)), seats: (e ?? from)?.seats ? String((e ?? from)!.seats) : '', every: (later ? '' : e?.every ?? '') as Every | '', bring: [] as string[] }), [error, setError] = useState(''), set = (x: Partial<typeof f>) => setF((o) => ({ ...o, ...x }));
  const [all, setAll] = useState(!!(e ?? from)), [occurrences, setOccurrences] = useState<Record<string, { value: string; pick: Occurrence }>>({});
  const originalStart = later ? undefined : e?.at ?? start, originalEnd = later ? undefined : e?.until, originals = (later ? [] : e?.days ?? []).slice(1).map((d) => d.at), originalOptions = f.more.map((k) => { const i = originals.findIndex((a) => toLocal(a) === k); return i < 0 ? undefined : originals.splice(i, 1)[0]; });
  const selected = (slot: string, value: string): Occurrence => occurrences[slot]?.value === value ? occurrences[slot]!.pick : '';
  const occurrence = (slot: string, label: string, value: string, original?: number) => needsOccurrence(value, original) && <Select label={label} hint={t('Nesta data a mesma hora acontece duas vezes. Escolhe antes ou depois do acerto do relógio.')} value={selected(slot, value)} onChange={(pick) => setOccurrences((o) => ({ ...o, [slot]: { value, pick } }))} options={ [['', t('Escolhe a ocorrência')], ['primeira', t('Primeira ocorrência (antes do acerto)')], ['segunda', t('Segunda ocorrência (depois do acerto)')]] } />;
  const day = new Date(eventMoment(f.at, originalStart, selected('at', f.at) || 'primeira')), free = Number.isNaN(+day) ? undefined : holiday(+day), sea = paper(f.tone, f.tone);
  const step = (i: number, x: Partial<{ at: string; what: string }>) => set({ plan: f.plan.map((o, n) => (n === i ? { ...o, ...x } : o)) });
  const face = async () => { const [x] = await pick('image/*'); if (!x) return; setBusy(true); try { set({ cover: (await send(x, { max: 1800 })).id }); } catch (k) { toast((k as Error).message); } setBusy(false); };
  const save = useDo('saveEvent', { quiet: true, also: ['posts'], done: (r) => { onClose(); done?.(r.id); } });
  const go = (x: FormEvent) => { x.preventDefault(); setError(''); const at = eventMoment(f.at, originalStart, selected('at', f.at)), days = f.more.flatMap((k, i) => k ? [eventMoment(k, originalOptions[i], selected(`more-${i}`, k))] : []), until = f.until && !days.length ? eventMoment(f.until, originalEnd, selected('until', f.until)) : undefined; if (!Number.isFinite(at) || days.some((d) => !Number.isFinite(d)) || (until !== undefined && !Number.isFinite(until))) {
    const unresolved = (value: string, original: number | undefined, slot: string) => needsOccurrence(value, original) && !selected(slot, value), ambiguous = unresolved(f.at, originalStart, 'at') || f.more.some((k, i) => unresolved(k, originalOptions[i], `more-${i}`)) || (until !== undefined && unresolved(f.until, originalEnd, 'until'));
    return setError(ambiguous ? t('Uma hora acontece duas vezes nessa data. Escolhe a primeira ou a segunda ocorrência.') : t('A hora não existe na data escolhida. Escolhe outra hora local.'));
  } if (until && until <= at) return setError(t('O encontro não pode acabar antes de começar. Vê as horas.')); save.mutate({ ...(e && { id: e.id }), ...(only && { only }), name: f.name, about: f.about, at, minimum:Number(f.minimum),access:f.access,rain:f.rain, place: f.place, audience: f.audience, tone: f.tone, cover: f.cover, plan: f.plan.filter((k) => k.at && k.what.trim()).map((k) => ({ at: k.at, what: k.what.trim() })), ...(until && { until }), ...(days.length && { days: [at, ...days] }), ...(!days.length && f.every && { every: f.every }), seats: Math.max(0, Math.round(Number(f.seats)) || 0), ...(!e && f.bring.length && { bring: f.bring }), ...(f.url.trim() && { url: /^https?:/.test(f.url) ? f.url : `https://${f.url}` }), ...(g && { group: g.id }) }, { onError: (k) => setError(t(k.message)) }); };
  return <Dialog quiet title={only ? t('Mudar só esta data') : later ? t('Adiar o encontro') : e ? t('Editar encontro') : t('Novo encontro')} onClose={onClose} foot={<><Button onClick={onClose}>{t('Cancelar')}</Button><Button type="submit" form="evento" variant="yes" disabled={save.isPending}>{later ? t('Adiar') : e ? t('Guardar') : t('Criar')}</Button></>}><form id="evento" onSubmit={go}><Stack gap={24}>{later && <Text kind="muted">{t('Propõe dois dias ou mais e quem ia diz em quais pode. Se já sabes o dia, deixa só um.')}</Text>}{!later && <div className="j-encontro" style={INK}><div data-mar={f.cover ? undefined : 'capa'} className={sea.paper} style={sea.style}>{f.cover && <Photo id={f.cover} />}<span>{f.cover && <IconButton label={t('Tirar capa')} icon={X} onClick={() => set({ cover: '' })} />}<IconButton label={busy ? t('A enviar…') : f.cover ? t('Trocar capa') : t('Juntar capa')} icon={Camera} disabled={busy} onClick={() => void face()} /></span></div><p><time dateTime={f.at}><b>{day.getDate() || '?'}</b><small>{Number.isNaN(+day) ? '' : day.toLocaleDateString(locale, { month: 'short' })}</small></time><span><b>{f.name.trim() || t('O teu encontro')}</b><small>{[!Number.isNaN(+day) && `${day.toLocaleDateString(locale, { weekday: 'long' })}, ${clock(+day)}`, f.place.trim()].filter(Boolean).join(', ')}</small></span></p>{!f.cover && <Swatches label={t('Cor da capa')} value={f.tone} onChange={(tone) => set({ tone })} />}</div>}<Field label={t('Nome')} required minLength={3} maxLength={80} value={f.name} onChange={(k) => set({ name: k.target.value })} /><When label={t('Começa')} required value={f.at} onChange={(k) => set({ at: k })} />{occurrence('at', t('Hora repetida do início'), f.at, originalStart)}{free && <Text kind="small">{t('Nesse dia é feriado: {name}. Há quem vá para fora.', { name: t(free) })}</Text>}{f.more.map((k, i) => <Line key={i} gap={8} end><span style={{ flexGrow: 1, minWidth: 0 }}><When label={t('Ou então')} required value={k} onChange={(v) => set({ more: f.more.map((o, n) => (n === i ? v : o)) })} />{occurrence(`more-${i}`, t('Hora repetida da proposta {n}', { n: i + 1 }), k, originalOptions[i])}</span><IconButton label={t('Tirar este dia')} icon={X} onClick={() => { setOccurrences((o) => Object.fromEntries(Object.entries(o).filter(([slot]) => !slot.startsWith('more-')))); set({ more: f.more.filter((_, n) => n !== i) }); }} /></Line>)}{f.more.length < 7 && (!e || e.days) && <div><Button small icon={CalendarPlus} onClick={() => set({ more: [...f.more, calendarShift(f.more.at(-1) || f.at || soonLocal, 1)] })}>{t('Propor outro dia')}</Button></div>}<Field label="Mínimo de participantes" hint="Uma hora antes, o encontro é cancelado se faltar gente." type="number" min={0} value={f.minimum} onChange={k=>set({minimum:k.target.value})}/>
    <Field label="Acessos, crianças e cães" maxLength={240} value={f.access} onChange={k=>set({access:k.target.value})}/>
    <Field label="Plano B se chover" maxLength={200} value={f.rain} onChange={k=>set({rain:k.target.value})}/>
    <Field label="Onde (só para quem vai)"  maxLength={120} value={f.place} onChange={(k) => set({ place: k.target.value })} /><Area label={t('Do que se trata')} maxLength={1500} value={f.about} onChange={(k) => set({ about: k.target.value })} />{!g && <Select label={t('Quem pode ver')} value={f.audience} onChange={(audience) => set({ audience })} options={[['amigos', t('Amigos')], ['convidados', t('Só quem eu convidar')], ['publico', t('Toda a gente')]]} />}{all ? <>{!f.more.length && <><When label={t('Acaba (opcional)')} value={f.until} onChange={(k) => set({ until: k })} />{occurrence('until', t('Hora repetida do fim'), f.until, originalEnd)}<Select label={t('Repete-se')} value={f.every} onChange={(every) => set({ every })} options={[['', t('Só desta vez')], ...Object.entries(EVERY).map(([k, v]) => [k as Every, t(v)] as const)]} /></>}<Field label={t('Ligação, se for à distância')} maxLength={300} value={f.url} onChange={(k) => set({ url: k.target.value })} /><Field label={t('Lugares')} type="number" min={1} max={5000} inputMode="numeric" hint={t('Se não disseres, cabe toda a gente. Se encher, quem chegar fica à espera de vaga.')} value={f.seats} onChange={(k) => set({ seats: k.target.value })} />{!e && <Words label={t('O que é preciso levar')} hint={t('Cada um fica com o que puder levar.')} value={f.bring} onChange={(bring) => set({ bring })} max={20} length={60} />}{!later && <Stack gap={12}><Text kind="strong">{t('Programa')}</Text>{f.plan.map((k, i) => <Line key={i} gap={8} end><span style={{ width: 132, flexShrink: 0 }}><When label={t('Hora')} kind="hora" required value={k.at} onChange={(v) => step(i, { at: v })} /></span><span style={{ flexGrow: 1, minWidth: 0 }}><Field label={t('O que acontece')} required maxLength={120} value={k.what} onChange={(v) => step(i, { what: v.target.value })} /></span><IconButton label={t('Tirar do programa')} icon={X} onClick={() => set({ plan: f.plan.filter((_, n) => n !== i) })} /></Line>)}{f.plan.length < 20 && <div><Button small icon={ListPlus} onClick={() => set({ plan: [...f.plan, { at: after(f.plan.at(-1)?.at, f.at.slice(11, 16)), what: '' }] })}>{f.plan.length ? t('Juntar outra hora') : t('Fazer o programa')}</Button></div>}</Stack>}</> : <div><Button variant="text" icon={ChevronDown} onClick={() => setAll(true)}>{t('Hora de acabar, programa, lugares e o que levar')}</Button></div>}<Wrong>{error}</Wrong></Stack></form></Dialog>;
}
