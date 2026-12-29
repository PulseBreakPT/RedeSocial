// Os encontros vistos num calendário, ao mês ou à semana, e a leitura de ficheiros .ics.
import * as stylex from '@stylexjs/stylex';
import { CalendarDays, ChevronLeft, ChevronRight, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { EventView } from '../../core/types';
import { rpc } from '../api/backend';
import { touch } from '../api/queries';
import { locale, t } from '../lib/i18n';
import { readIcs, type Found } from '../lib/ics';
import { pick } from '../lib/media';
import { fullDate, plural, sameDay } from '../lib/util';
import { bp, c, font } from '../theme/tokens.stylex';
import { Button, Card, Empty, Heading, IconButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { CheckRow, Chips, Line, Pad, Row, Stack, Text, Wrong } from '../ui/kit';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';

const s = stylex.create({
  grid: { display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: { default: 8, [bp.phone]: 2 }, marginTop: 14 }, head: { textAlign: 'center', fontSize: 12, fontWeight: 600, color: c.muted, paddingBottom: 4 },
  day: { display: 'grid', justifyItems: 'center', alignContent: 'center', gap: 4, minHeight: { default: 56, [bp.phone]: 46 }, borderRadius: 12, fontFamily: font.figures, fontSize: 20, fontWeight: 600, color: c.ink, backgroundColor: { default: 'transparent', ':hover': c.hover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 }, out: { color: c.muted, opacity: 0.55 }, today: { boxShadow: `inset 0 0 0 2px ${c.edge}` }, on: { backgroundColor: { default: c.solid, ':hover': c.solid }, color: c.onSolid }, dot: { width: 6, height: 6, borderRadius: '50%', backgroundColor: 'currentcolor' }, none: { opacity: 0 },
});
const start = (d: Date) => { const k = new Date(d); k.setHours(0, 0, 0, 0); return k; }, monday = (d: Date) => { const k = start(d); k.setDate(k.getDate() - ((k.getDay() + 6) % 7)); return k; }, plus = (d: Date, n: number) => { const k = new Date(d); k.setDate(k.getDate() + n); return k; };
const on = (e: EventView, d: Date) => (e.days ? e.days.some((k) => sameDay(k.at, d.getTime())) : e.at < plus(d, 1).getTime() && (sameDay(e.at, d.getTime()) || (e.until ?? e.at) > d.getTime()));
export function Calendar({ events }: { events: EventView[] }) {
  const [by, setBy] = useState<'mes' | 'semana'>('mes'), [day, setDay] = useState(() => start(new Date())), first = by === 'mes' ? monday(new Date(day.getFullYear(), day.getMonth(), 1)) : monday(day), last = new Date(day.getFullYear(), day.getMonth() + 1, 0), n = by === 'semana' ? 7 : Math.ceil((Math.round((last.getTime() - first.getTime()) / 864e5) + 1) / 7) * 7, days = Array.from({ length: n }, (_, i) => plus(first, i));
  const move = (d: 1 | -1) => setDay(by === 'semana' ? plus(day, 7 * d) : new Date(day.getFullYear(), day.getMonth() + d, 1)), list = events.filter((e) => on(e, day)), title = by === 'mes' ? day.toLocaleDateString(locale, { month: 'long', year: 'numeric' }) : t('Semana de {when}', { when: first.toLocaleDateString(locale, { day: 'numeric', month: 'long' }) });
  return <Card label={t('Calendário')}><Pad><Line between wrap gap={12}><Heading>{title[0]!.toUpperCase() + title.slice(1)}</Heading><Line gap={4}><Button small variant="text" onClick={() => setDay(start(new Date()))}>{t('Hoje')}</Button><IconButton label={t('Anterior')} icon={ChevronLeft} onClick={() => move(-1)} /><IconButton label={t('Seguinte')} icon={ChevronRight} onClick={() => move(1)} /></Line></Line><Chips label={t('Ver por')} value={by} onChange={setBy} options={[['mes', t('Mês')], ['semana', t('Semana')]]} />
    <div {...stylex.props(s.grid)}>{days.slice(0, 7).map((d) => <span key={d.getDay()} aria-hidden {...stylex.props(s.head)}>{d.toLocaleDateString(locale, { weekday: 'short' }).slice(0, 3)}</span>)}{days.map((d) => { const k = events.filter((e) => on(e, d)).length, here = sameDay(d.getTime(), day.getTime()); return <button key={d.getTime()} type="button" aria-pressed={here} aria-label={`${d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}, ${k ? plural(k, 'evento', 'eventos') : t('nada marcado')}`} onClick={() => setDay(d)} {...stylex.props(s.day, by === 'mes' && d.getMonth() !== day.getMonth() && s.out, sameDay(d.getTime(), Date.now()) && s.today, here && s.on)}>{d.getDate()}<span {...stylex.props(s.dot, !k && s.none)} /></button>; })}</div></Pad>
    {list.length ? <ul>{list.map((e) => <Row key={e.id} title={e.name} sub={[e.days ? t('Dia por escolher') : fullDate(e.at), e.place, e.cancelled && t('Cancelado')].filter(Boolean).join(', ')} to={`/eventos/${e.id}`} />)}</ul> : <Empty icon={CalendarDays} title={t('Neste dia não há nada marcado')} />}</Card>;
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
