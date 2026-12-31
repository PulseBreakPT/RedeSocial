// Os encontros vistos num calendário, ao mês ou à semana, e a leitura de ficheiros .ics.
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Coffee, Upload } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { holiday } from '../../core/sinais';
import type { EventView } from '../../core/types';
import { rpc } from '../api/backend';
import { touch } from '../api/queries';
import { locale, t } from '../lib/i18n';
import { readIcs, type Found } from '../lib/ics';
import { pick } from '../lib/media';
import { clock, fullDate, plural, sameDay } from '../lib/util';
import { Button, Card, Empty, Heading, IconButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { CheckRow, Chips, Line, Pad, Row, Stack, Tag, Text, Wrong } from '../ui/kit';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';
import { openPlan } from './gather';
import { INK } from './ink';
import './encontro/calendario.css';

const start = (d: Date) => { const k = new Date(d); k.setHours(0, 0, 0, 0); return k; }, monday = (d: Date) => { const k = start(d); k.setDate(k.getDate() - ((k.getDay() + 6) % 7)); return k; }, plus = (d: Date, n: number) => { const k = new Date(d); k.setDate(k.getDate() + n); return k; };
const on = (e: EventView, d: Date) => (e.days ? e.days.some((k) => sameDay(k.at, d.getTime())) : e.at < plus(d, 1).getTime() && (sameDay(e.at, d.getTime()) || (e.until ?? e.at) > d.getTime()));
/** Avança por mês civil, mantendo o dia quando existe. */
const month = (d: Date, n: number) => { const k = new Date(d.getFullYear(), d.getMonth() + n, 1); k.setDate(Math.min(d.getDate(), new Date(k.getFullYear(), k.getMonth() + 1, 0).getDate())); return k; };
export function Calendar({ events }: { events: EventView[] }) {
  const [by, setBy] = useState<'mes' | 'semana'>('mes'), [day, setDay] = useState(() => start(new Date())), first = by === 'mes' ? monday(new Date(day.getFullYear(), day.getMonth(), 1)) : monday(day), last = new Date(day.getFullYear(), day.getMonth() + 1, 0), n = by === 'semana' ? 7 : Math.ceil((Math.round((last.getTime() - first.getTime()) / 864e5) + 1) / 7) * 7, days = Array.from({ length: n }, (_, i) => plus(first, i));
  const grid = useRef<HTMLDivElement>(null), focusNext = useRef(false);
  useLayoutEffect(() => {
    if (!focusNext.current) return;
    focusNext.current = false;
    grid.current?.querySelector<HTMLButtonElement>('button[tabindex="0"]')?.focus();
  }, [day]);
  const choose = (d: Date, focus: boolean) => { focusNext.current = focus; setDay(d); };
  const keys = (e: KeyboardEvent<HTMLButtonElement>, d: Date) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey && !['PageUp', 'PageDown'].includes(e.key)) return;
    const shift = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    let next: Date | undefined;
    if (shift) next = plus(d, shift);
    else if (e.key === 'Home') next = monday(d);
    else if (e.key === 'End') next = plus(monday(d), 6);
    else if (e.key === 'PageUp' || e.key === 'PageDown') { const delta = e.key === 'PageUp' ? -1 : 1; next = e.shiftKey ? month(d, delta * 12) : by === 'semana' ? plus(d, delta * 7) : month(d, delta); }
    if (next) { e.preventDefault(); choose(next, true); }
  };
  const move = (d: 1 | -1) => setDay(by === 'semana' ? plus(day, 7 * d) : new Date(day.getFullYear(), day.getMonth() + d, 1)), list = events.filter((e) => on(e, day)), title = by === 'mes' ? day.toLocaleDateString(locale, { month: 'long', year: 'numeric' }) : t('Semana de {when}', { when: first.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }) });
  const long = day.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' }), feast = holiday(+day), next = events.filter((e) => !e.cancelled && !e.days && e.at >= +plus(day, 1)).sort((a, b) => a.at - b.at)[0];
  // Hoje combina-se à hora que o próprio «Combinar» sugere; noutro dia, já vai preenchido.
  const plan = () => openPlan(sameDay(+day, Date.now()) ? {} : { date: +day + 12 * 36e5 });
  return <Card label={t('Calendário')}><Pad><Line between wrap gap={12}><div aria-live="polite"><Heading>{title[0]!.toUpperCase() + title.slice(1)}</Heading></div><Line gap={4}><Button small variant="text" onClick={() => setDay(start(new Date()))}>{t('Hoje')}</Button><IconButton label={t('Anterior')} icon={ChevronLeft} onClick={() => move(-1)} /><IconButton label={t('Seguinte')} icon={ChevronRight} onClick={() => move(1)} /></Line></Line><Chips label={t('Ver por')} value={by} onChange={setBy} options={[['mes', t('Mês')], ['semana', t('Semana')]]} />
    <div ref={grid} role="grid" aria-label={t('Dias do calendário. Usa as setas para mudar de dia, Home e End para os extremos da semana, Page Up e Page Down para mudar o período; com Shift, o ano.')} className="e-cal" style={INK}><div role="row">{days.slice(0, 7).map((d) => <span key={d.getDay()} role="columnheader" aria-label={d.toLocaleDateString(locale, { weekday: 'long' })} className="e-cal-nome">{d.toLocaleDateString(locale, { weekday: 'short' }).slice(0, 3)}</span>)}</div>{Array.from({ length: days.length / 7 }, (_, i) => <div key={i} role="row">{days.slice(i * 7, i * 7 + 7).map((d) => { const some = events.filter((e) => on(e, d)), k = some.length, free = holiday(+d), here = sameDay(d.getTime(), day.getTime()), today = sameDay(d.getTime(), Date.now()); return <div key={d.getTime()} role="gridcell" aria-selected={here}><button type="button" tabIndex={here ? 0 : -1} aria-pressed={here} aria-current={today ? 'date' : undefined} aria-label={`${d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, ${free ? `${t('feriado de {name}', { name: t(free) })}, ` : ''}${k ? plural(k, 'evento', 'eventos') : t('nada marcado')}`} onKeyDown={(e) => keys(e, d)} onClick={(e) => choose(d, e.currentTarget === document.activeElement)} data-fora={(by === 'mes' && d.getMonth() !== day.getMonth()) || undefined} data-feriado={free ? '' : undefined}><b>{d.getDate()}</b>
      {/* No telemóvel, um ponto por encontro; com largura, o nome. Quem ouve já tem a contagem no botão. */}
      <span className="e-cal-tem" aria-hidden>{some.slice(0, 2).map((e) => <i key={e.id} data-vou={e.mine === 'vou' || undefined} data-off={e.cancelled || undefined}>{e.name}</i>)}{k > 2 && <small>{t('e mais {n}', { n: k - 2 })}</small>}{!k && free && <small>{t(free)}</small>}</span></button></div>; })}</div>)}</div></Pad>
    <div className="e-cal-dia" style={INK} aria-live="polite"><Pad><Line between wrap gap={12}><Heading small>{long[0]!.toUpperCase() + long.slice(1)}{feast && <> <Tag>{t(feast)}</Tag></>}</Heading>{+plus(day, 1) > Date.now() && list.length > 0 && <Button small icon={Coffee} onClick={plan}>{t('Combinar neste dia')}</Button>}</Line></Pad>
      {list.length ? <ul>{list.map((e) => <Row key={e.id} lead={<span className="e-cal-hora">{e.days ? '?' : clock(e.at)}</span>} title={e.name} sub={[e.days && t('Dia por escolher'), e.cancelled ? t('Cancelado') : e.mine === 'vou' && t('Tu vais'), e.place].filter(Boolean).join(', ') || t('Marcado por {name}', { name: e.host?.name ?? '' })} to={`/eventos/${e.id}`} />)}</ul>
        : <Empty icon={CalendarDays} title={t('Neste dia não há nada marcado')} action={<Line gap={8} wrap>{+plus(day, 1) > Date.now() && <Button icon={Coffee} onClick={plan}>{t('Combinar neste dia')}</Button>}{next && <Button variant="text" icon={ArrowRight} onClick={() => setDay(start(new Date(next.at)))}>{t('Ir para o próximo encontro')}</Button>}</Line>}>{next && t('O próximo é {name}, {when}.', { name: next.name, when: fullDate(next.at) })}</Empty>}</div></Card>;
}

// ---------- trazer encontros de outra agenda ----------
function Import({ list, onClose }: { list: Found[]; onClose: () => void }) {
  const [off, setOff] = useState<number[]>([]), [saved, setSaved] = useState<number[]>([]), [busy, setBusy] = useState(false), [error, setError] = useState(''), sending = useRef(false), alive = useRef(true);
  const chosen = list.map((e, i) => ({ e, i })).filter(({ i }) => !off.includes(i) && !saved.includes(i));
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const go = async () => {
    if (sending.current || !chosen.length) return;
    sending.current = true; setBusy(true); setError('');
    let n = 0;
    try {
      for (const { e, i } of chosen) {
        if (!alive.current) break;
        try {
          await rpc('saveEvent', { name: e.name, about: e.about, at: e.at, ...(e.until && { until: e.until }), place: e.place, audience: 'convidados', tone: 0 });
          n++;
          if (alive.current) setSaved((l) => [...l, i]);
        } catch (x) {
          if (alive.current) setError(t('Não foi possível confirmar «{name}»: {error} Verifica se já aparece em Eventos antes de tentar outra vez.', { name: e.name, error: (x as Error).message }));
          break;
        }
      }
      if (n) touch('events');
      if (n === chosen.length || !alive.current && n) {
        toast(t('Já cá estão {n}. Só tu os vês, até convidares alguém.', { n: plural(saved.length + n, 'encontro', 'encontros') }));
        if (alive.current) onClose();
      }
    } finally { sending.current = false; if (alive.current) setBusy(false); }
  };
  return <Dialog title={t('Trazer do calendário')} onClose={onClose} foot={<Button variant="primary" disabled={busy || !chosen.length} onClick={() => void go()}>{busy ? t('A trazer…') : t('Trazer {n}', { n: chosen.length })}</Button>}><Stack><Text kind="muted">{t('Escolhe o que queres trazer. Nada é publicado: ficam só para ti e para quem convidares.')}</Text>{list.map((e, i) => <fieldset key={i} disabled={busy || saved.includes(i)} style={{ border: 0, padding: 0, margin: 0, minInlineSize: 0 }}><CheckRow label={e.name} hint={[fullDate(e.at), e.place, saved.includes(i) && t('Já importado')].filter(Boolean).join(', ')} checked={!off.includes(i)} onChange={(v) => setOff((l) => v ? l.filter((k) => k !== i) : [...l, i])} /></fieldset>)}<div><div role="status">{busy && <Text kind="small">{t('A importar…')}</Text>}{saved.length > 0 && <Text kind="small">{t('Já importados: {n}', { n: plural(saved.length, 'encontro', 'encontros') })}</Text>}</div><Wrong>{error}</Wrong></div></Stack></Dialog>;
}
export async function importIcs() {
  const [f] = await pick('.ics,text/calendar'); if (!f) return; if (f.size > 1_000_000) return toast(t('Este ficheiro é grande demais, desculpa.'));
  const list = readIcs(await f.text()).filter((e) => e.at > Date.now()).slice(0, 30); if (!list.length) return toast(t('Não há encontros futuros neste ficheiro.')); show((close) => <Import list={list} onClose={close} />);
}
export const IMPORT_ICON = Upload;
