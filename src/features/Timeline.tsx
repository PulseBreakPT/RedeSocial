import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { CalendarDays, EyeOff, HeartHandshake, History, Star, Undo2 } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { rpc, type Out } from '../api/backend';
import { useDo } from '../api/queries';
import { locale, t } from '../lib/i18n';
import { firstName, fullDate, plural } from '../lib/util';
import { Avatar, Button, Card, Empty, Go, Heading, Icon, IconButton } from '../ui/controls';
import { Chips, Line, Menu, Pad, Row, SearchField, Select, Stack, Text } from '../ui/kit';
import { Photo } from '../ui/media';
import { RowsSkeleton } from '../ui/Skeleton';
import { toast } from '../ui/toast';
import { useMarks } from './marks';
import { Failed } from './PostList';
import './plus.css';
import './recordar.css';

type Moment = Out<'getTimeline'>['items'][number];
/** Deixa de aparecer nas memórias. Nada se apaga e dá para voltar atrás. */
export async function forget(id: string, on = true) {
  try { await rpc('hideMemory', { id, on }); const { touch } = await import('../api/queries'); touch('posts'); toast(on ? t('Já não lembramos isto.') : t('Voltamos a lembrar isto.'), on ? { action: { label: t('Voltar atrás'), run: () => void forget(id, false) } } : {}); } catch (e) { toast((e as Error).message); }
}
/** O que se pode esconder numa publicação ou num encontro. */
export const hides = (id: string, people: { id: string; name: string }[]) => [{ label: t('Não lembrar isto'), icon: EyeOff, run: () => void forget(id) }, ...people.slice(0, 4).map((p) => ({ label: t('Não lembrar {name}', { name: firstName(p.name) }), note: t('O que tiveres com esta pessoa deixa de aparecer aqui'), icon: EyeOff, run: () => void forget(p.id) }))];

/** O dia em grande, o mês ao lado. */
const Day = ({ at }: { at: number }) => { const d = new Date(at); return <time className="y-quando" dateTime={d.toISOString()} data-dica={fullDate(at)}>{d.getDate()}<i>{d.toLocaleDateString(locale, { month: 'short' }).replace('.', '')}</i></time>; };
function One({ m, star }: { m: Moment; star: ReturnType<typeof useMarks> }) {
  const kind = m.kind === 'encontro' ? t('Encontro') : m.kind === 'amizade' ? t('Ficaram amigos') : m.person.friendship === 'eu' ? t('Publicaste') : t('{name} marcou-te', { name: firstName(m.person.name) });
  return <li data-tipo={m.kind} data-so-texto={!m.photo || undefined}>
    <Go to={m.href}>{m.photo && <span className="y-foto"><Photo id={m.photo} /><Day at={m.at} /></span>}<span className="y-dizer">{!m.photo && <Day at={m.at} />}<small>{m.kind === 'amizade' ? <Avatar who={m.person} size={32} /> : m.kind === 'encontro' && <Icon as={CalendarDays} size={16} />}{kind}</small><span>{m.kind === 'amizade' ? m.person.name : m.text || t('Fotografia')}</span></span></Go>
    <div className="y-mais"><Menu label={t('Opções desta recordação')} items={[m.kind === 'publicacao' && { label: star.has(m.id) ? t('Tirar dos favoritos') : t('Pôr nos favoritos'), icon: Star, on: star.has(m.id), run: () => star.set(m.id, !star.has(m.id)) }, ...(m.kind === 'amizade' ? hides(m.id, []) : hides(m.id, m.person.friendship === 'eu' ? [] : [m.person]))]} /></div>
  </li>;
}
/** Várias amizades do mesmo dia contam-se juntas, com as caras todas. */
function Many({ all }: { all: Moment[] }) {
  return <li data-tipo="amizade" data-largo>
    <div className="y-dizer"><Day at={all[0]!.at} /><small><Icon as={HeartHandshake} size={16} />{plural(all.length, 'amizade nova', 'amizades novas')}</small><ul className="x-juntas">{all.map((m) => <li key={m.id}><Go to={m.href}><Avatar who={m.person} size={48} /><small>{firstName(m.person.name)}</small></Go></li>)}</ul></div>
    <div className="y-mais"><Menu label={t('Opções destas amizades')} items={all.map((m) => ({ label: t('Não lembrar a amizade com {name}', { name: firstName(m.person.name) }), icon: EyeOff, run: () => void forget(m.id) }))} /></div>
  </li>;
}
const together = (list: Moment[]) => list.reduce<Moment[][]>((out, m) => { const last = out.at(-1); if (m.kind === 'amizade' && last?.[0]!.kind === 'amizade' && new Date(last[0]!.at).toDateString() === new Date(m.at).toDateString()) last.push(m); else out.push([m]); return out; }, []);
/** A vida no Largo, ano a ano. Dá para ver só um ano, ou só o que se viveu com uma pessoa. */
export function Timeline() {
  const [who, setWho] = useState(''), [year, setYear] = useState(''), [all, setAll] = useState(false), [find, setFind] = useState(''), text = useDeferredValue(find.trim()), star = useMarks('momento'), [best, setBest] = useState(false), back = useDo('hideMemory', { also: ['posts'] });
  const q = useInfiniteQuery({ queryKey: ['posts', 'getTimeline', who, year, text], initialPageParam: '', queryFn: ({ pageParam }) => rpc('getTimeline', { ...(who && { who }), ...(year && { year: Number(year) }), ...(text && { q: text }), ...(pageParam && { after: pageParam }) }), getNextPageParam: (p) => p.next, placeholderData: keepPreviousData });
  if (q.error) return <Failed error={q.error} retry={() => void q.refetch()} />; if (!q.data) return <RowsSkeleton />;
  const top = q.data.pages[0]!, items = q.data.pages.flatMap((p) => p.items), years = [...new Set(items.map((m) => new Date(m.at).getFullYear()))];
  return <>
    {(top.years.length > 0 || top.people.length > 0) && <Card><Pad><Stack gap={8}><SearchField label={t('Procurar nas recordações')} value={find} maxLength={60} onChange={setFind} />{star.list.length > 0 && <Chips label={t('Mostrar')} value={best ? 'sim' : ''} onChange={(v) => setBest(!!v)} options={[['', t('Tudo')], ['sim', t('Favoritos'), Star]]} />}{top.people.length > 0 && <Chips row label={t('Com quem')} value={who} onChange={setWho} options={[['', t('Com toda a gente')], ...top.people.map((p) => [p.id, firstName(p.name)] as const)]} />}{top.years.length > 1 && <div><Select compact label={t('Ano')} value={year} onChange={setYear} options={[['', t('Todos os anos')], ...top.years.map((y) => [String(y), String(y)] as const)]} /></div>}</Stack></Pad></Card>}
    {best && <Card><Pad><Heading>{t('Momentos favoritos')}</Heading></Pad><ul>{star.list.map((k) => <Row key={k.target} title={k.name} to={k.href}><IconButton label={t('Tirar dos favoritos')} icon={Star} filled onClick={() => star.set(k.target, false)} /></Row>)}</ul></Card>}
    {!best && !items.length && <Card><Empty icon={History} title={who || year || text ? t('Com estes filtros não encontrámos nada') : t('A tua história começa agora')} action={who || year || text ? <Button onClick={() => { setFind(''); setWho(''); setYear(''); }}>{t('Ver tudo')}</Button> : undefined}>{who || year || text ? undefined : t('O que publicares, os encontros a que fores e as amizades que fizeres ficam aqui, ano a ano.')}</Empty></Card>}
    {!best && years.map((y) => <Card key={y} label={String(y)}><Pad><div className="y-anos"><div className="y-titulo-ano"><h2>{y}</h2>{!who && !text && <Button small icon={History} onClick={() => void import('./Ano').then((m) => m.openYear(y))}>{t('Resumo do ano')}</Button>}</div><ol className="y-revista">{together(items.filter((m) => new Date(m.at).getFullYear() === y)).map((l) => l.length > 1 ? <Many key={l[0]!.id} all={l} /> : <One key={`${l[0]!.kind}${l[0]!.id}`} m={l[0]!} star={star} />)}</ol></div></Pad></Card>)}
    {!best && q.hasNextPage && <Pad><Button full disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>{q.isFetchingNextPage ? t('É só um instante…') : t('Ver mais antigas')}</Button></Pad>}
    {top.hidden.length > 0 && <Card><Pad><Line between gap={8}><Text kind="muted">{plural(top.hidden.length, 'coisa que não queres lembrar', 'coisas que não queres lembrar')}</Text><Button small aria-expanded={all} onClick={() => setAll(!all)}>{all ? t('Fechar') : t('Ver')}</Button></Line></Pad>{all && <ul>{top.hidden.map((h) => <Row key={h.id} title={h.name}><IconButton label={t('Voltar a lembrar {name}', { name: h.name })} icon={Undo2} onClick={() => back.mutate({ id: h.id, on: false })} /></Row>)}</ul>}</Card>}
  </>;
}
