import { When } from '../ui/When';
import * as stylex from '@stylexjs/stylex';
import { CalendarDays, ChevronDown, Coffee, Dices, Footprints, Goal, Sun, Utensils, Wine, type LucideIcon } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { Every, Person } from '../../core/types';
import { rpc } from '../api/backend';
import { touch } from '../api/queries';
import { addToFeed } from '../api/feedInsertion';
import { locale, t } from '../lib/i18n';
import { firstName, fullDate, plural, toLocal } from '../lib/util';
import { Button, Field, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Chips, Line, Select, Stack, Switch, Text, Wrong } from '../ui/kit';
import { Words } from '../ui/WordsField';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';
import { EVERY } from './gather';
import { calendarShift, eventMoment, needsOccurrence, type Occurrence } from './event-time';
import { INK } from './ink';
import './janelas.css';
import { paper } from './paper';
import { pickPeople } from './pick';

/** O que se combina, com a hora a que costuma ser e o que costuma fazer falta. */
const WHAT: [string, LucideIcon, string, string[]][] = [['Café', Coffee, '17:00', []], ['Petisco', Wine, '18:30', ['Pão', 'Queijo', 'Bebidas', 'Gelo']], ['Almoço', Utensils, '13:00', ['Entrada', 'Bebidas', 'Pão', 'Sobremesa']], ['Jantar', Utensils, '20:00', ['Entrada', 'Bebidas', 'Pão', 'Sobremesa']], ['Passeio', Footprints, '10:00', ['Água', 'Fruta', 'Carro']], ['Bola', Goal, '19:00', ['Bola', 'Coletes', 'Água']], ['Jogos', Dices, '21:00', ['Cartas', 'Jogo de tabuleiro', 'Petiscos']], ['Praia', Sun, '10:00', ['Chapéu de sol', 'Geleira', 'Água', 'Raquetes']]];
const s = stylex.create({
  time: { width: 130 }, grow: { flexGrow: 1 },
});
const at = (days: number, hour: string) => { const d = new Date(), [h, m] = hour.split(':').map(Number); d.setDate(d.getDate() + days); d.setHours(h!, m!, 0, 0); return +d; };
/** O sábado que vem ou, se estiver a um dia, o domingo: há sempre uma escolha para o fim de semana. */
const weekend = () => { const n = (6 - new Date().getDay() + 7) % 7; return n > 1 ? [n, 'Sábado'] as const : [n + 1 > 1 ? n + 1 : 7, n + 1 > 1 ? 'Domingo' : 'Sábado'] as const; };
const dayName = (n: number) => n < 2 ? t(n ? 'Amanhã' : 'Hoje') : new Date(at(n, '12:00')).toLocaleDateString(locale, { weekday: 'short', day: 'numeric' });

export interface PlanStart { /** Com quem. Fica só entre essas pessoas. */ who?: Person[]; what?: string; /** Um dia certo. */ date?: number; place?: string }
/** Combinar qualquer coisa em três toques: o quê, quando e onde. Para os amigos, fica um evento e uma publicação a perguntar quem alinha; entre pessoas escolhidas, só o convite. */
function Plan({ start, onClose }: { start: PlanStart; onClose: () => void }) {
  const [what, setWhat] = useState(start.what ?? 'Café'), [hour, setHour] = useState(WHAT.find(([k]) => k === start.what)?.[2] ?? (start.what ? '20:00' : '17:00')), [soon, name] = weekend(), [day, setDay] = useState(() => (start.date ? 'data' : at(0, '17:00') > Date.now() + 18e5 ? '0' : '1')), [date, setDate] = useState(() => toLocal(start.date ?? at(3, '12:00')).slice(0, 10)), [place, setPlace] = useState(start.place ?? ''), [who, setWho] = useState<'amigos' | 'publico' | 'convidados'>(start.who ? 'convidados' : 'amigos'), [guests, setGuests] = useState(start.who ?? []), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [many, setMany] = useState(false), [picks, setPicks] = useState<string[]>([]), [more, setMore] = useState(false), [every, setEvery] = useState<Every | ''>(''), [seats, setSeats] = useState(''), [bring, setBring] = useState<string[]>([]);
  const [occurrences, setOccurrences] = useState<Record<string, Occurrence>>({});
  // A escolha do dia é civil: não deixa Date alterar a hora durante o acerto dos relógios.
  const local = (n: string) => calendarShift(`${toLocal(Date.now()).slice(0, 10)}T${hour}`, Number(n));
  const values = many ? picks.map(local) : [day === 'data' ? `${date}T${hour}` : local(day)];
  const moments = values.map((value) => eventMoment(value, undefined, occurrences[value] ?? ''));
  const days = many ? moments.filter((k) => k > Date.now()).sort((a, b) => a - b) : [], when = many ? days[0] ?? 0 : moments[0]!, title = what.trim(), usual = WHAT.find(([k]) => k === what), tone = Math.max(0, WHAT.findIndex(([k]) => k === what)) % 6, sea = paper(tone, tone);
  const choose = (k: string) => { const hour = WHAT.find((w) => w[0] === k)![2]; setWhat(k); setHour(hour); if (day === '0' && at(0, hour) < Date.now() + 18e5) setDay('1'); };
  const people = () => pickPeople({ title: t('Quem convidas?'), yes: t('Escolher'), min: 1, value: guests.map((p) => p.id), onDone: (_, l) => setGuests(l) });
  const go = async (e: FormEvent) => {
    e.preventDefault(); setError(''); if (title.length < 3) return setError(t('Escreve o que queres combinar.')); if (moments.some((k) => !Number.isFinite(k))) return setError(values.some((v) => needsOccurrence(v) && !occurrences[v]) ? t('Uma hora acontece duas vezes nessa data. Escolhe a primeira ou a segunda ocorrência.') : t('A hora não existe na data escolhida. Escolhe outra hora local.')); if (many && days.length < 2) return setError(t('Escolhe pelo menos dois dias.')); if (!(when > Date.now())) return setError(t('Essa hora já lá vai. Escolhe outra.')); if (who === 'convidados' && !guests.length) return people(); setBusy(true);
    try {
      const ev = await rpc('saveEvent', { name: usual ? t(title) : title, about: '', at: when, place: place.trim(), audience: who, tone, ...(many && { days }), ...(!many && every && { every }), ...(Number(seats) > 0 && { seats: Number(seats) }), ...(bring.length && { bring }) });
      if (who === 'convidados') { await rpc('inviteToEvent', { id: ev.id, who: guests.map((p) => p.id) }); toast(t('Os convites já seguiram.'), { to: `/eventos/${ev.id}` }); }
      else { const post = await rpc('publish', { text: many ? t('Que dia vos dá mais jeito?') : t('Quem alinha?'), audience: who, media: [], event: ev.id }); void rpc('getPost', { id: post.id }).then(addToFeed, () => touch('posts')); toast(t('Combinado! Avisamos-te assim que alguém alinhar.'), { to: `/eventos/${ev.id}` }); }
      touch('events'); onClose();
    } catch (k) { setError((k as Error).message); setBusy(false); }
  };
  return <Dialog quiet title={t('Combinar')} onClose={onClose} foot={<><Button onClick={onClose}>{t('Cancelar')}</Button><Button type="submit" form="combinar" variant="primary" disabled={busy}>{who === 'convidados' ? t('Convidar') : many ? t('Perguntar o dia') : t('Perguntar quem alinha')}</Button></>}>
    <form id="combinar" onSubmit={(e) => void go(e)}><Stack gap={16}>
      <div aria-live="polite" data-mar="capa" className={`${sea.paper} j-capa`} style={sea.style}><i><Icon as={usual?.[1] ?? CalendarDays} size={24} /></i><div><strong>{title ? t(title) : t('Outra coisa')}{place.trim() && `, ${place.trim()}`}</strong><small>{many ? days.length ? plural(days.length, 'dia à escolha', 'dias à escolha') : t('Escolhe os dias') : Number.isFinite(when) && fullDate(when)}{who === 'convidados' && guests.length > 0 && `, ${t('com {names}', { names: guests.map((p) => firstName(p.name)).join(', ') })}`}</small></div></div>
      <Stack gap={8}><Text kind="strong">{t('O quê')}</Text><div role="group" aria-label={t('O quê')} className="j-ideias" style={INK}>{WHAT.map(([k, icon]) => <button key={k} type="button" aria-pressed={k === what} onClick={() => choose(k)}><Icon as={icon} size={24} />{t(k)}</button>)}</div><Field label={t('Ou escreve tu')} value={usual ? '' : what} maxLength={80} onChange={(e) => setWhat(e.target.value)} /></Stack>
      <Stack gap={8}><Text kind="strong">{t('Quando')}</Text>
        {many ? <Chips label={t('Dias à escolha')} value={picks} onChange={(k) => setPicks((l) => (l.includes(k) ? l.filter((x) => x !== k) : [...l, k].slice(-8)))} options={Array.from({ length: 12 }, (_, n) => [String(n), dayName(n)] as const).filter(([n]) => at(Number(n), hour) > Date.now())} /> : <Chips label={t('Quando')} value={day} onChange={setDay} options={[['0', t('Hoje')], ['1', t('Amanhã')], [String(soon), t(name)], ['data', t('Outro dia')]]} />}
        <Line gap={12}>{!many && day === 'data' && <When label={t('Dia')} kind="dia" required value={date} min={toLocal(Date.now()).slice(0, 10)} style={s.grow} onChange={(e) => setDate(e)} />}<When label={t('Hora')} kind="hora" required value={hour} style={s.time} onChange={(e) => setHour(e)} /></Line>
        {values.filter((value) => needsOccurrence(value)).map((value) => <Select key={value} label={t('Hora repetida') + ': ' + new Date(value).toLocaleDateString(locale, { day: 'numeric', month: 'long' })} hint={t('Nesta data a mesma hora acontece duas vezes. Escolhe antes ou depois do acerto do relógio.')} value={occurrences[value] ?? ''} onChange={(pick) => setOccurrences((o) => ({ ...o, [value]: pick }))} options={ [['', t('Escolhe a ocorrência')], ['primeira', t('Primeira ocorrência (antes do acerto)')], ['segunda', t('Segunda ocorrência (depois do acerto)')]] } />)}
        <Switch label={t('Escolhemos o dia em conjunto')} hint={t('Propões vários e cada um diz em quais pode.')} checked={many} onChange={setMany} /></Stack>
      <Field label={t('Onde')} value={place} maxLength={120} onChange={(e) => setPlace(e.target.value)} />
      <Stack gap={8}><Text kind="strong">{t('Quem pode vir')}</Text><Chips label={t('Quem pode vir')} value={who} onChange={(k) => { setWho(k); if (k === 'convidados' && !guests.length) people(); }} options={[['amigos', t('Os meus amigos')], ['convidados', t('Só quem eu escolher')], ['publico', t('Quem quiser')]]} />{who === 'convidados' && guests.length > 0 && <Line between gap={12}><Text kind="muted">{guests.map((p) => p.name).join(', ')}</Text><Button small onClick={people}>{t('Mudar')}</Button></Line>}</Stack>
      {more ? <><Words label={t('O que é preciso levar')} hint={t('Cada um fica com o que puder levar.')} value={bring} onChange={setBring} max={20} length={60} />{!!usual?.[3].length && !bring.length && <div><Button small onClick={() => setBring(usual[3].map((k) => t(k)))}>{t('Usar a lista do costume')}</Button></div>}<Field label={t('Lugares')} type="number" min={1} max={5000} inputMode="numeric" hint={t('Se não disseres, cabe toda a gente. Se encher, quem chegar fica à espera de vaga.')} value={seats} onChange={(e) => setSeats(e.target.value)} />{!many && <Select label={t('Repete-se')} value={every} onChange={setEvery} options={[['', t('Só desta vez')], ...Object.entries(EVERY).map(([k, v]) => [k as Every, t(v)] as const)]} />}</> : <div><Button variant="text" icon={ChevronDown} onClick={() => setMore(true)}>{t('O que levar, lugares e repetição')}</Button></div>}
      <Wrong>{error && t(error)}</Wrong>
    </Stack></form>
  </Dialog>;
}
export const openPlan = (start: PlanStart = {}) => show((close) => <Plan start={start} onClose={close} />);
