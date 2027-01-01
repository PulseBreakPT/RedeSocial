// O ano em resumo: o que se viveu, mês a mês, com quem e em que fotografias. Só a própria pessoa o vê.
import { CalendarDays, Film, HeartHandshake, Images, PenLine, UsersRound } from 'lucide-react';
import { useGet } from '../api/queries';
import { locale, t } from '../lib/i18n';
import { firstName, plural } from '../lib/util';
import { Avatar, Button, Go, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Text } from '../ui/kit';
import { Photo } from '../ui/media';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';
import { openFilm } from './Filmstrip';
import { INK } from './ink';
import './ano.css';

export const openYear = (year: number) => show((close) => <Ano year={year} onClose={close} />);
const month = (k: number, how: 'long' | 'narrow') => new Date(2024, k, 1).toLocaleDateString(locale, { month: how }), dated = (at: number) => new Date(at).toLocaleDateString(locale, { day: 'numeric', month: 'long' });
function Ano({ year, onClose }: { year: number; onClose: () => void }) {
  const { data: y, error } = useGet('getYear', { year }), top = y ? Math.max(1, ...y.months) : 1, full = y ? y.months.indexOf(Math.max(...y.months)) : 0;
  const facts = y ? ([[PenLine, y.posts, 'publicação', 'publicações'], [CalendarDays, y.met, 'encontro', 'encontros'], [HeartHandshake, y.friends.length, 'amizade nova', 'amizades novas'], [UsersRound, y.groups.length, 'comunidade nova', 'comunidades novas']] as const).filter(([, n]) => n > 0) : [];
  return <Dialog title={t('O teu ano de {year}', { year })} onClose={onClose}>{error ? <Text kind="muted">{error.message}</Text> : !y ? <RowsSkeleton /> : !y.total ? <Text kind="muted">{t('Deste ano não há nada guardado.')}</Text> : <div className="an-ano" style={INK}>
    {y.photos.length > 0 && <div className="an-fotos" data-n={Math.min(4, y.photos.length)}>{y.photos.slice(0, 4).map((p) => <span key={p.media.id}><Photo id={p.media.id} alt={p.media.alt ?? ''} filter={p.media.filter} /></span>)}</div>}
    {y.photos.length > 1 && <Button full icon={Film} onClick={() => openFilm(String(year), y.photos)}>{t('Ver as fotografias em filme')}</Button>}
    {facts.length > 0 && <ul className="an-contas">{facts.map(([icon, n, one, many]) => <li key={one}><Icon as={icon} size={20} /><b>{n}</b><small>{t(n === 1 ? one : many)}</small></li>)}</ul>}
    {y.total > 2 && <section><h3>{t('{month} foi o mês mais cheio', { month: month(full, 'long').replace(/^./, (k) => k.toUpperCase()) })}</h3><ol className="an-meses">{y.months.map((n, k) => <li key={k} data-cheio={k === full || undefined} aria-label={`${month(k, 'long')}: ${plural(n, 'momento', 'momentos')}`}><i style={{ height: `${n ? 12 + (n / top) * 88 : 4}%` }} /><small aria-hidden>{month(k, 'narrow')}</small></li>)}</ol></section>}
    {y.people.length > 0 && <section><h3>{t('Com quem o viveste')}</h3><ul className="an-gente">{y.people.map((p) => <li key={p.id}><Go to={`/nos/${p.id}`} onClick={onClose}><Avatar who={p} size={64} /><small>{firstName(p.name)}</small></Go></li>)}</ul></section>}
    {y.events.length > 0 && <section><h3>{t('Onde estiveste')}</h3><ul className="an-linhas">{y.events.map((e) => <li key={e.id}><Go to={e.href} onClick={onClose}><b>{e.text}</b><small>{dated(e.at)}</small></Go></li>)}</ul></section>}
    {y.first && <section><h3>{t('Como começou e como acabou')}</h3><ul className="an-linhas">{[y.first, ...(y.last ? [y.last] : [])].map((m) => <li key={m.id}><Go to={m.href} onClick={onClose}><b>{m.kind === 'amizade' ? t('Começou a amizade com {name}', { name: firstName(m.person.name) }) : m.text || t('Uma fotografia')}</b><small>{dated(m.at)}</small></Go></li>)}</ul></section>}
    <Text kind="small">{t('Só tu vês este resumo. O que escondeste das recordações também não entra aqui.')}</Text>
  </div>}</Dialog>;
}
/** O convite para rever o ano: aparece quando ele está a acabar e nos primeiros dias do seguinte. */
export const yearNow = (d = new Date()) => (d.getMonth() === 11 && d.getDate() >= 15 ? d.getFullYear() : d.getMonth() === 0 && d.getDate() <= 20 ? d.getFullYear() - 1 : undefined);
export function Convite() {
  const year = yearNow(), { data } = useGet('getYear', { year: year ?? 2000 });
  return year && data && data.total > 2 ? <button type="button" className="an-convite" onClick={() => openYear(year)}><span aria-hidden><Icon as={Images} size={24} /></span><span><b>{t('O teu ano de {year}', { year })}</b><small>{t('O que viveste por cá, mês a mês e com quem')}</small></span></button> : null;
}
