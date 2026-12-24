import * as stylex from '@stylexjs/stylex';
import { Coffee, Dices, Footprints, Goal, Sun, Utensils, Wine, type LucideIcon } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { rpc } from '../api/backend';
import { addToFeed, touch } from '../api/queries';
import { t } from '../lib/i18n';
import { fullDate, toLocal } from '../lib/util';
import { deckTheme } from '../theme/themes';
import { c, font } from '../theme/tokens.stylex';
import { Button, Field } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Chips, Line, Stack, Text, Wrong } from '../ui/kit';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';

/** O que se combina, com a hora a que costuma ser. */
const WHAT: [string, LucideIcon, string][] = [['Café', Coffee, '17:00'], ['Petisco', Wine, '18:30'], ['Almoço', Utensils, '13:00'], ['Jantar', Utensils, '20:00'], ['Passeio', Footprints, '10:00'], ['Bola', Goal, '19:00'], ['Jogos', Dices, '21:00'], ['Praia', Sun, '10:00']];
const s = stylex.create({
  sum: { borderRadius: 16, padding: 18, backgroundColor: c.deck, color: c.ink }, big: { fontFamily: font.big, fontSize: 24, fontWeight: 700, lineHeight: 1.22, letterSpacing: '-.035em', textWrap: 'balance' }, sub: { display: 'block', color: c.muted, fontSize: 14 }, time: { width: 130 }, grow: { flexGrow: 1 },
});
const at = (days: number, hour: string) => { const d = new Date(), [h, m] = hour.split(':').map(Number); d.setDate(d.getDate() + days); d.setHours(h!, m!, 0, 0); return +d; };
/** O sábado que vem ou, se estiver a um dia, o domingo: há sempre uma escolha para o fim de semana. */
const weekend = () => { const n = (6 - new Date().getDay() + 7) % 7; return n > 1 ? [n, 'Sábado'] as const : [n + 1 > 1 ? n + 1 : 7, n + 1 > 1 ? 'Domingo' : 'Sábado'] as const; };

/** Combinar qualquer coisa em três toques: o quê, quando e onde. Fica um evento e uma publicação a perguntar quem alinha. */
function Plan({ onClose }: { onClose: () => void }) {
  const [what, setWhat] = useState('Café'), [hour, setHour] = useState('17:00'), [soon, name] = weekend(), [day, setDay] = useState(() => (at(0, '17:00') > Date.now() + 18e5 ? '0' : '1')), [date, setDate] = useState(() => toLocal(at(3, '12:00')).slice(0, 10)), [place, setPlace] = useState(''), [who, setWho] = useState<'amigos' | 'publico'>('amigos'), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const when = day === 'data' ? +new Date(`${date}T${hour}`) : at(Number(day), hour), late = !(when > Date.now()), title = what.trim();
  const pick = (k: string) => { const usual = WHAT.find((w) => w[0] === k)![2]; setWhat(k); setHour(usual); if (day === '0' && at(0, usual) < Date.now() + 18e5) setDay('1'); };
  const go = async (e: FormEvent) => {
    e.preventDefault(); setError(''); if (title.length < 3) return setError(t('Escreve o que queres combinar.')); if (late) return setError(t('Essa hora já passou. Escolhe outra.')); setBusy(true);
    try { const ev = await rpc('saveEvent', { name: title, about: '', at: when, place: place.trim(), audience: who, tone: 0 }); const post = await rpc('publish', { text: t('Quem alinha?'), audience: who, media: [], event: ev.id }); touch('events'); void rpc('getPost', { id: post.id }).then(addToFeed, () => touch('posts')); toast(t('Combinado. Avisamos-te quando alguém alinhar.'), { to: `/eventos/${ev.id}` }); onClose(); } catch (k) { setError((k as Error).message); setBusy(false); }
  };
  return <Dialog title={t('Combinar')} onClose={onClose} foot={<><Button onClick={onClose}>{t('Cancelar')}</Button><Button type="submit" form="combinar" variant="primary" disabled={busy}>{t('Perguntar quem alinha')}</Button></>}>
    <form id="combinar" onSubmit={(e) => void go(e)}><Stack gap={18}>
      <div aria-live="polite" {...stylex.props(deckTheme, s.sum)}><strong {...stylex.props(s.big)}>{title || t('Outra coisa')}{place.trim() && `, ${place.trim()}`}</strong><span {...stylex.props(s.sub)}>{Number.isFinite(when) && fullDate(when)}</span></div>
      <Stack gap={8}><Text kind="strong">{t('O quê')}</Text><Chips label={t('O quê')} value={what} onChange={pick} options={WHAT.map(([k, icon]) => [k, t(k), icon] as const)} /><Field label={t('Ou escreve tu')} value={WHAT.some(([k]) => k === what) ? '' : what} maxLength={80} onChange={(e) => setWhat(e.target.value)} /></Stack>
      <Stack gap={8}><Text kind="strong">{t('Quando')}</Text><Chips label={t('Quando')} value={day} onChange={setDay} options={[['0', t('Hoje')], ['1', t('Amanhã')], [String(soon), t(name)], ['data', t('Outro dia')]]} /><Line gap={10}>{day === 'data' && <Field label={t('Dia')} type="date" required value={date} min={toLocal(Date.now()).slice(0, 10)} style={s.grow} onChange={(e) => setDate(e.target.value)} />}<Field label={t('Hora')} type="time" required value={hour} style={s.time} onChange={(e) => setHour(e.target.value)} /></Line></Stack>
      <Field label={t('Onde')} value={place} maxLength={120} onChange={(e) => setPlace(e.target.value)} />
      <Stack gap={8}><Text kind="strong">{t('Quem pode vir')}</Text><Chips label={t('Quem pode vir')} value={who} onChange={setWho} options={[['amigos', t('Os meus amigos')], ['publico', t('Quem quiser')]]} /></Stack>
      <Wrong>{error && t(error)}</Wrong>
    </Stack></form>
  </Dialog>;
}
export const openPlan = () => show((close) => <Plan onClose={close} />);
