import * as stylex from '@stylexjs/stylex';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { CalendarDays, EyeOff, HeartHandshake, History, Star, Undo2 } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { rpc, type Out } from '../api/backend';
import { useDo } from '../api/queries';
import { locale, t } from '../lib/i18n';
import { firstName, fullDate, plural } from '../lib/util';
import { bp, c, font } from '../theme/tokens.stylex';
import { Button, Card, Empty, Go, Heading, Icon, IconButton } from '../ui/controls';
import { Chips, Line, Menu, Pad, Row, SearchField, Select, Stack, Text } from '../ui/kit';
import { Photo } from '../ui/media';
import { RowsSkeleton } from '../ui/Skeleton';
import { toast } from '../ui/toast';
import { useMarks } from './marks';
import { Failed } from './PostList';

type Moment = Out<'getTimeline'>['items'][number];
const s = stylex.create({
  year: { fontFamily: font.figures, fontSize: { default: 44, [bp.phone]: 36 }, fontWeight: 600, lineHeight: 1 },
  list: { display: 'grid', marginTop: 10 },
  one: { position: 'relative', display: 'grid', gridTemplateColumns: '48px minmax(0, 1fr) auto', gap: 12, alignItems: 'start', paddingBlock: 12 },
  // O fio que liga os momentos passa por trás do dia de cada um.
  thread: { '::before': { content: '""', position: 'absolute', left: 23, top: 0, bottom: 0, width: 2, backgroundColor: c.rule } },
  day: { position: 'relative', display: 'grid', justifyItems: 'center', paddingBlock: 4, backgroundColor: c.paper, textAlign: 'center' }, n: { fontFamily: font.figures, fontSize: 24, fontWeight: 600, lineHeight: 1 }, month: { fontSize: 12, color: c.muted },
  hit: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 12, alignItems: 'start', minHeight: 44, textDecorationLine: { default: 'none', ':hover': 'underline' } }, kind: { display: 'flex', alignItems: 'center', gap: 8, color: c.muted, fontSize: 13 }, say: { overflowWrap: 'anywhere' }, shot: { width: 64, height: 64, borderRadius: 12, overflow: 'hidden' },
});
/** Deixa de aparecer nas memórias. Nada se apaga e dá para voltar atrás. */
export async function forget(id: string, on = true) {
  try { await rpc('hideMemory', { id, on }); const { touch } = await import('../api/queries'); touch('posts'); toast(on ? t('Combinado, já não lembramos isto.') : t('Combinado, voltamos a lembrar isto.'), on ? { action: { label: t('Voltar atrás'), run: () => void forget(id, false) } } : {}); } catch (e) { toast((e as Error).message); }
}
/** O que se pode esconder numa publicação ou num encontro. */
export const hides = (id: string, people: { id: string; name: string }[]) => [{ label: t('Não lembrar isto'), icon: EyeOff, run: () => void forget(id) }, ...people.slice(0, 4).map((p) => ({ label: t('Não lembrar {name}', { name: firstName(p.name) }), note: t('O que tiveres com esta pessoa deixa de aparecer aqui'), icon: EyeOff, run: () => void forget(p.id) }))];

function One({ m, star }: { m: Moment; star: ReturnType<typeof useMarks> }) {
  const d = new Date(m.at), kind = m.kind === 'encontro' ? t('Encontro') : m.kind === 'amizade' ? t('Ficaram amigos') : m.person.friendship === 'eu' ? t('Publicaste') : t('{name} marcou-te', { name: firstName(m.person.name) });
  return <li {...stylex.props(s.one, s.thread)}>
    <time dateTime={d.toISOString()} data-dica={fullDate(m.at)} {...stylex.props(s.day)}><span {...stylex.props(s.n)}>{d.getDate()}</span><span {...stylex.props(s.month)}>{d.toLocaleDateString(locale, { month: 'short' }).replace('.', '')}</span></time>
    <Go to={m.href} style={s.hit}><span><span {...stylex.props(s.kind)}>{m.kind !== 'publicacao' && <Icon as={m.kind === 'encontro' ? CalendarDays : HeartHandshake} size={14} />}{kind}</span><span {...stylex.props(s.say)}>{m.kind === 'amizade' ? m.person.name : m.text || t('Fotografia')}</span></span>{m.photo && <span {...stylex.props(s.shot)}><Photo id={m.photo} /></span>}</Go>
    <Menu label={t('Opções desta recordação')} items={[m.kind === 'publicacao' && { label: star.has(m.id) ? t('Tirar dos favoritos') : t('Pôr nos favoritos'), icon: Star, on: star.has(m.id), run: () => star.set(m.id, !star.has(m.id)) }, ...(m.kind === 'amizade' ? hides(m.id, []) : hides(m.id, m.person.friendship === 'eu' ? [] : [m.person]))]} />
  </li>;
}
/** A vida no Largo, ano a ano. Dá para ver só um ano, ou só o que se viveu com uma pessoa. */
export function Timeline() {
  const [who, setWho] = useState(''), [year, setYear] = useState(''), [all, setAll] = useState(false), [find, setFind] = useState(''), text = useDeferredValue(find.trim()), star = useMarks('momento'), [best, setBest] = useState(false), back = useDo('hideMemory', { also: ['posts'] });
  const q = useInfiniteQuery({ queryKey: ['posts', 'getTimeline', who, year, text], initialPageParam: '', queryFn: ({ pageParam }) => rpc('getTimeline', { ...(who && { who }), ...(year && { year: Number(year) }), ...(text && { q: text }), ...(pageParam && { after: pageParam }) }), getNextPageParam: (p) => p.next, placeholderData: keepPreviousData });
  if (q.error) return <Failed error={q.error} retry={() => void q.refetch()} />; if (!q.data) return <RowsSkeleton />;
  const top = q.data.pages[0]!, items = q.data.pages.flatMap((p) => p.items), years = [...new Set(items.map((m) => new Date(m.at).getFullYear()))];
  return <>
    {(top.years.length > 0 || top.people.length > 0) && <Card><Pad><Stack gap={12}><SearchField label={t('Procurar nas recordações')} value={find} maxLength={60} onChange={setFind} />{star.list.length > 0 && <Chips label={t('Mostrar')} value={best ? 'sim' : ''} onChange={(v) => setBest(!!v)} options={[['', t('Tudo')], ['sim', t('Favoritos'), Star]]} />}{top.people.length > 0 && <Chips label={t('Com quem')} value={who} onChange={setWho} options={[['', t('Com toda a gente')], ...top.people.map((p) => [p.id, firstName(p.name)] as const)]} />}{top.years.length > 1 && <div><Select compact label={t('Ano')} value={year} onChange={setYear} options={[['', t('Todos os anos')], ...top.years.map((y) => [String(y), String(y)] as const)]} /></div>}</Stack></Pad></Card>}
    {best && <Card><Pad><Heading>{t('Momentos favoritos')}</Heading></Pad><ul>{star.list.map((k) => <Row key={k.target} title={k.name} to={k.href}><IconButton label={t('Tirar dos favoritos')} icon={Star} filled onClick={() => star.set(k.target, false)} /></Row>)}</ul></Card>}
    {!best && !items.length && <Card><Empty icon={History} title={who || year || text ? t('Com estes filtros não encontrámos nada') : t('A tua história começa agora')} action={who || year || text ? <Button onClick={() => { setFind(''); setWho(''); setYear(''); }}>{t('Ver tudo')}</Button> : undefined}>{who || year || text ? undefined : t('O que publicares, os encontros a que fores e as amizades que fizeres ficam aqui, ano a ano.')}</Empty></Card>}
    {!best && years.map((y) => <Card key={y} label={String(y)}><Pad><h2 {...stylex.props(s.year)}>{y}</h2><ol {...stylex.props(s.list)}>{items.filter((m) => new Date(m.at).getFullYear() === y).map((m) => <One key={`${m.kind}${m.id}`} m={m} star={star} />)}</ol></Pad></Card>)}
    {!best && q.hasNextPage && <Pad><Button full disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>{q.isFetchingNextPage ? t('É só um instante…') : t('Ver mais antigas')}</Button></Pad>}
    {top.hidden.length > 0 && <Card><Pad><Line between gap={12}><Text kind="muted">{plural(top.hidden.length, 'coisa que não queres lembrar', 'coisas que não queres lembrar')}</Text><Button small aria-expanded={all} onClick={() => setAll(!all)}>{all ? t('Fechar') : t('Ver')}</Button></Line></Pad>{all && <ul>{top.hidden.map((h) => <Row key={h.id} title={h.name}><IconButton label={t('Voltar a lembrar {name}', { name: h.name })} icon={Undo2} onClick={() => back.mutate({ id: h.id, on: false })} /></Row>)}</ul>}</Card>}
  </>;
}
