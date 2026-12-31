import { Cake, CalendarDays, Phone } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useGet } from '../../api/queries';
import { locale, t } from '../../lib/i18n';
import { clock, firstName } from '../../lib/util';
import { Avatar, Go, GoButton, Icon } from '../../ui/controls';
import { Board } from './pecas';

type Thing = { id: string; at: number; to: string; title: string; sub: string; mark: ReactNode; lead: ReactNode };
/** Os próximos sete dias numa só vista: quem faz anos, encontros e chamadas marcadas. */
export default function Semana() {
  const { data: cakes } = useGet('getBirthdays'), { data: events } = useGet('getEvents', { when: 'futuros' }), { data: calls } = useGet('getPlans'), [picked, pick] = useState<number>();
  if (!cakes || !events || !calls) return null;
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const day = (n: number) => { const d = new Date(start); d.setDate(d.getDate() + n); return +d; };
  const all: Thing[] = [
    ...cakes.filter((b) => b.days < 7).map((b) => ({ id: b.person.id, at: day(b.days), to: '/aniversarios', title: t('Anos de {name}', { name: firstName(b.person.name) }), sub: b.wished ? t('Já lhe deste os parabéns') : t('Não te esqueças dos parabéns'), mark: <Avatar key={b.person.id} who={b.person} size={24} />, lead: <Avatar who={b.person} size={40} seal={<Icon as={Cake} size={12} />} /> })),
    ...events.filter((e) => !e.cancelled && !e.days).map((e) => ({ id: e.id, at: e.at, to: `/eventos/${e.id}`, title: e.name, sub: `${clock(e.at)}${e.place ? `, ${e.place}` : ''}${e.mine === 'vou' ? `. ${t('Vais')}` : ''}`, mark: <i key={e.id}><Icon as={CalendarDays} size={14} /></i>, lead: <i><Icon as={CalendarDays} size={20} /></i> })),
    ...calls.filter((k) => !k.plan.cancelled && !k.plan.over).map((k) => ({ id: k.id, at: k.plan.at, to: `/mensagens/${k.chat.id}`, title: k.plan.title || t('Chamada marcada'), sub: `${clock(k.plan.at)}, ${k.chat.name}`, mark: <i key={k.id}><Icon as={Phone} size={14} /></i>, lead: <i><Icon as={Phone} size={20} /></i> })),
  ];
  const days = [0, 1, 2, 3, 4, 5, 6].map((n) => ({ n, at: day(n), list: all.filter((k) => k.at >= day(n) && k.at < day(n + 1)).sort((a, b) => a.at - b.at) })), first = days.find((d) => d.list.length);
  if (!first) return null;
  const open = days[picked ?? first.n]!, name = (at: number, how: 'short' | 'long') => new Date(at).toLocaleDateString(locale, how === 'short' ? { weekday: 'short' } : { weekday: 'long', day: 'numeric', month: 'long' }).slice(0, how === 'short' ? 3 : undefined);
  return <Board title={t('A tua semana')} action={<GoButton small variant="text" to="/eventos">{t('Ver encontros')}</GoButton>}><div className="m-corpo">
    <div className="m-semana" role="group" aria-label={t('Escolher o dia')}>{days.map((d) => <button key={d.n} type="button" aria-pressed={d === open} aria-label={`${name(d.at, 'long')}, ${d.list.length ? t('{n} para ver', { n: d.list.length }) : t('sem nada marcado')}`} onClick={() => pick(d.n)}><small>{d.n ? name(d.at, 'short') : t('hoje')}</small><b>{new Date(d.at).getDate()}</b><span className="m-marcas">{d.list.slice(0, 2).map((k) => k.mark)}</span></button>)}</div>
    <div className="m-dia" aria-live="polite">{open.list.length ? open.list.map((k) => <Go key={k.id} to={k.to}>{k.lead}<span><b className="m-uma">{k.title}</b><small className="m-uma">{k.sub}</small></span></Go>) : <p className="m-nota">{t('Nada marcado. É um bom dia para combinar alguma coisa.')}</p>}</div>
  </div></Board>;
}
