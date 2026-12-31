import './palco.css';
import './activity.css';
// O que fiz: gostos, comentários e o que vi, para rever, voltar a abrir ou apagar.
import { When } from '../ui/When';
import { MyTime } from '../features/society';
import { FaceRail } from '../features/social';
import { Mosaic } from '../features/Mosaic';
import * as stylex from '@stylexjs/stylex';
import { useInfiniteQuery } from '@tanstack/react-query';
import { ChartNoAxesColumn, CheckCheck, Download, Eye, Heart, History, ListChecks, MessageCircle, SearchX, Trash2, X, type LucideIcon } from 'lucide-react';
import { useDeferredValue, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import type { Activity as Did, Page as Part, Person } from '../../core/types';
import { rpc } from '../api/backend';
import { useDo, useMe, pages } from '../api/queries';
import { Numbers } from '../features/Numbers';
import { Said, Seen } from '../features/Rasto';
import { Aside } from '../features/people';
import { Columns, Failed, useMore } from '../features/PostList';
import { Page, tight } from '../layout/Page';
import { t } from '../lib/i18n';
import { REACTION } from '../lib/reactions';
import { flushSeen } from '../lib/seen';
import { download } from '../lib/util';
import { openHidden } from '../features/PostCard';
import { ago, clip, dayLabel, fullDate, plural } from '../lib/util';
import { night } from '../theme/themes';
import { bp, c } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Avatar, Button, Card, Empty, GoButton, Heading, Icon } from '../ui/controls';
import { Segments } from '../ui/Segments';
import { Line, Pad, SearchField, Select, Switch, Text } from '../ui/kit';
import { RowsSkeleton } from '../ui/Skeleton';
import { toast } from '../ui/toast';
import { Ritmo } from '../features/montra/conta';
import '../ui/canto.css';

const s = stylex.create({
  day: { paddingBottom: 2 }, item: { position: 'relative', display: 'flex', alignItems: 'center', gap: 4, marginInline: { default: 12, [bp.phone]: 4 }, borderRadius: 16, backgroundColor: { default: 'transparent', ':hover': c.inset } }, on: { backgroundColor: { default: c.soft, ':hover': c.soft } },
  row: { flexGrow: 1, display: 'flex', alignItems: 'flex-start', gap: 16, minHeight: 72, padding: 12, borderRadius: 16, textAlign: 'left', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 },
  face: { position: 'relative', flexShrink: 0 }, mark: { backgroundColor: c.ink, color: c.paper }, love: { backgroundColor: c.like },
  text: { flexGrow: 1, fontSize: 16, lineHeight: 1.45, overflowWrap: 'anywhere' }, said: { display: 'block', width: 'fit-content', maxWidth: '100%', marginBottom: 4, paddingBlock: 8, paddingInline: 12, borderRadius: 16, backgroundColor: c.hover }, what: { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', color: c.second }, when: { display: 'block', color: c.muted, fontSize: 13 },
  box: { flexShrink: 0, width: 22, height: 22, marginLeft: 14, accentColor: c.solid }, gone: { display: 'grid', placeItems: 'center', width: 48, height: 48, borderRadius: '50%', backgroundColor: c.inset, color: c.muted },
  bar: { position: 'sticky', zIndex: 4, bottom: { default: 16, [bp.compact]: 'calc(92px + env(safe-area-inset-bottom))' }, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginInline: { default: 24, [bp.phone]: 10 }, marginTop: 14, padding: 8, paddingLeft: 18, borderRadius: 16, backgroundColor: c.deck, color: c.ink, boxShadow: c.float }, n: { flexGrow: 1, fontWeight: 600 },
});
type Span = '' | '7' | '30' | '365' | 'datas';
type Kind = 'gostos' | 'comentarios' | 'vistos';
const WORDS: Record<Kind, { title: string; drop: string; all: string; note: string; done: string; empty: string; hint: string }> = {
  gostos: { title: 'Gostos', drop: 'Tirar', all: 'Tirar todos os gostos?', note: 'Os teus gostos saem dessas publicações e comentários. Depois não dá para voltar atrás.', done: 'Já saiu.', empty: 'Ainda não deste nenhum gosto', hint: 'Os gostos que fores dando ficam aqui guardados.' },
  comentarios: { title: 'Comentários', drop: 'Apagar', all: 'Apagar todos os comentários?', note: 'Desaparecem para toda a gente, com as respostas que tiverem. Depois não dá para voltar atrás.', done: 'Já está apagado.', empty: 'Ainda não comentaste nada', hint: 'O que fores dizendo nas publicações dos outros fica aqui guardado.' },
  vistos: { title: 'Vistos', drop: 'Tirar da lista', all: 'Limpar o que viste?', note: 'Só tu vês esta lista. As publicações continuam a contar como vistas.', done: 'Já saiu da lista.', empty: 'Por aqui não há nada', hint: 'Aqui fica o que leste com calma e os vídeos que viste.' },
};
type Tab = Kind | 'numeros';
const tabs = (): { id: Tab; label: string; icon: LucideIcon }[] => [{ id: 'gostos', label: t('Gostos'), icon: Heart }, { id: 'comentarios', label: t('Comentários'), icon: MessageCircle }, { id: 'vistos', label: t('Vistos'), icon: Eye }, { id: 'numeros', label: t('Números'), icon: ChartNoAxesColumn }];
const about = (p: NonNullable<Did['post']>) => clip(p.text || p.words?.lines.join(' ') || p.poll?.options.map((o) => o.label).join(', ') || (p.media.length ? t('Fotografia ou vídeo') : t('Publicação')), 160);

export default function Activity() { const [params, set] = useSearchParams(); return params.get('ver') === 'numeros' ? <Page title={t('A tua atividade')} sub={t('Só tu vês esta página')} tabs={tabs()} tab="numeros" onTab={(ver: Tab) => set({ ver }, { replace: true })}><Columns side={<Aside />}><Numbers /></Columns></Page> : <Done />; }
function Done() {
  const [params, setParams] = useSearchParams(), asked = params.get('ver'), kind: Kind = asked === 'comentarios' || asked === 'vistos' ? asked : 'gostos', w = WORDS[kind], me = useMe(), [picked, setPicked] = useState<Set<string>>(), [find, setFind] = useState(''), text = useDeferredValue(find.trim()), [old, setOld] = useState<'novo' | 'velho'>('novo'), [span, setSpan] = useState<Span>(''), [from, setFrom] = useState(''), [to, setTo] = useState(''), more = { ...(text && { q: text }), ...(span === 'datas' ? { ...(from && { from: +new Date(`${from}T00:00`) }), ...(to && { to: +new Date(`${to}T00:00`) + 864e5 }) } : span && { days: Number(span) }), ...(old === 'velho' && { old: true }) };
  const q = useInfiniteQuery({ queryKey: ['posts', 'getActivity', kind, text, old, span, from, to, 'paginas'], initialPageParam: undefined as string | undefined, queryFn: ({ pageParam }) => rpc('getActivity', { kind, ...more, ...(pageParam && { after: pageParam }) }) as Promise<Part<Did> & { total: number }>, getNextPageParam: (p) => p.next });
  const items = q.data?.pages.flatMap((p) => p.items), total = q.data?.pages[0]?.total ?? 0, mark = useMore(q, items?.length), clear = useDo('clearActivity', { done: (r) => { setPicked(undefined); toast(r.n === 1 ? t(w.done) : t('{n} já estão tratados.', { n: r.n })); } }), set = useDo('updateSettings'), keep = me.settings.historico !== false;
  useEffect(() => setPicked(undefined), [kind, text, span]);
  // O que se acabou de ver ainda pode estar por enviar.
  useEffect(() => { if (kind === 'vistos') void flushSeen().then(() => q.refetch()); }, [kind]);
  const days: [string, Did[]][] = []; for (const i of items ?? []) { const d = dayLabel(i.at); if (days.at(-1)?.[0] === d) days.at(-1)![1].push(i); else days.push([d, [i]]); }
  // Com quem se tem mais troca, a partir do que já está à vista.
  const met = new Map<string, { who: Person; n: number }>(); for (const { post } of items ?? []) if (post && post.author.id !== me.id) { const k = met.get(post.author.id); if (k) k.n++; else met.set(post.author.id, { who: post.author, n: 1 }); }
  const tops = [...met.values()].sort((a, b) => b.n - a.n).slice(0, 12), fresh = useInfiniteQuery({ ...pages('getOutside', {}), enabled: !!items && !items.length }).data?.pages[0]?.items;
  const flip = (id: string) => setPicked((l) => { const n = new Set(l); if (!n.delete(id)) n.add(id); return n; });
  const wipe = async (ids?: string[]) => { if (!ids ? await ask({ title: t(w.all), text: t(w.note), yes: t(w.drop), danger: kind !== 'vistos' }) : kind !== 'comentarios' || await ask({ title: ids.length === 1 ? t('Apagar este comentário?') : t('Apagar {n} comentários?', { n: ids.length }), text: t(w.note), yes: t('Apagar'), danger: true })) clear.mutate({ kind, ...(ids && { ids }) }); };
  return (
    <Page title={t('A tua atividade')} sub={t('Só tu vês esta página')} tabs={tabs()} tab={kind as Tab} onTab={(v: Tab) => setParams({ ver: v }, { replace: true })} above={tops.length > 1 && !picked && <div className="q-fila q-gente"><h2 className="q-rotulo">{t(kind === 'gostos' ? 'De quem mais gostas' : kind === 'comentarios' ? 'Com quem mais falas' : 'Quem mais vês')}</h2><FaceRail bare people={tops.map((k) => k.who)} say={(p) => String(tops.find((k) => k.who.id === p.id)!.n)} /></div>}
      actions={total > 0 && <><Button icon={picked ? X : ListChecks} style={tight} aria-pressed={!!picked} onClick={() => setPicked(picked ? undefined : new Set())}>{picked ? t('Cancelar') : t('Escolher')}</Button>{!text && !span && <Button variant="danger" icon={Trash2} style={tight} disabled={clear.isPending} onClick={() => void wipe()}>{t('Limpar tudo')}</Button>}</>}>
      <Columns side={<Aside />}>
        {kind === 'vistos' && <Card><Pad><Switch label={t('Guardar o que vejo')} hint={t('Desliga se quiseres uma pausa. O que já cá está fica até o limpares.')} checked={keep} onChange={(historico) => set.mutate({ historico })} /></Pad></Card>}
        {(total > 5 || !!text || old === 'velho' || !!span) && <Card><Pad><SearchField label={t('Procurar na tua atividade')} value={find} maxLength={60} onChange={setFind} /><div style={{ paddingTop: 14 }}><Segments label={t('Ordem')} value={old} onChange={setOld} options={[['novo', t('Mais recentes')], ['velho', t('Do princípio')]]} /></div><div style={{ paddingTop: 10 }}><Select compact label={t('De quando')} value={span} onChange={setSpan} options={[['', t('De sempre')], ['7', t('Desta semana')], ['30', t('Deste mês')], ['365', t('Deste ano')], ['datas', t('Entre datas…')]]} />{span === 'datas' && <div style={{ paddingTop: 10 }}><Line gap={12} wrap><When label={t('De')} kind="dia" max={to || undefined} value={from} onChange={(e) => setFrom(e)} /><When label={t('Até')} kind="dia" min={from || undefined} value={to} onChange={(e) => setTo(e)} /></Line></div>}</div></Pad></Card>}
        {q.error ? <Failed error={q.error} retry={() => void q.refetch()} /> : !items ? <Card><RowsSkeleton /></Card> : !items.length ? span && !text ? <Card><Empty icon={History} title={t('Nesta altura não há nada')} action={<Button onClick={() => setSpan('')}>{t('Ver de sempre')}</Button>} /></Card> : text ? <Card><Empty icon={SearchX} title={t('Não encontrámos nada para “{q}”', { q: text })}>{t('Tenta com uma palavra ou com o nome de quem publicou.')}</Empty></Card> : <Card><Empty icon={kind === 'gostos' ? Heart : kind === 'comentarios' ? MessageCircle : History} title={t(w.empty)}>{t(kind === 'vistos' && !keep ? 'O histórico está em pausa, como pediste.' : w.hint)}</Empty></Card>
          : <>{!picked && !text && <Ritmo times={items.map((i) => i.at)} />}{!picked ? days.map(([d, list]) => <Card key={d} style={s.day}><Pad><Heading action={<span className="ac-n">{list.length}</span>}>{d}</Heading></Pad>{kind === 'comentarios' ? <Said list={list} drop={(i) => void wipe([i])} busy={clear.isPending} /> : <Seen list={list} label={t(w.drop)} drop={(i) => void wipe([i])} busy={clear.isPending} />}</Card>) : days.map(([d, list]) => <Card key={d} style={s.day}><Pad><Heading>{d}</Heading></Pad><ul>{list.map((i) => { const on = picked.has(i.id), inner = <><span {...stylex.props(s.face)}>{i.post ? <Avatar who={i.post.author} size={48} gap={2.5} seal={i.reaction && <span {...stylex.props(s.mark, i.reaction === 'gosto' && s.love)}><Icon as={REACTION[i.reaction][1]} size={13} filled={i.reaction === 'gosto'} /></span>} /> : <span {...stylex.props(s.gone)}><Icon as={i.reaction ? REACTION[i.reaction][1] : Eye} /></span>}</span><span {...stylex.props(s.text)}>{i.comment && <span {...stylex.props(s.said)}>{i.comment.text}</span>}{i.post ? <><strong>{i.post.author.name}</strong><span {...stylex.props(s.what)}>{about(i.post)}</span></> : <span {...stylex.props(s.what)}>{t('A publicação já não está cá.')}</span>}<span {...stylex.props(s.when)}>{ago(i.at)}</span></span></>;
            return <li key={i.id} {...stylex.props(s.item, on && s.on)}><input type="checkbox" checked={on} aria-label={t('Escolher')} onChange={() => flip(i.id)} {...stylex.props(s.box)} /><button type="button" tabIndex={-1} onClick={() => flip(i.id)} {...stylex.props(s.row)}>{inner}</button></li>; })}</ul></Card>)}</>}
        {!q.error && items && !items.length && !text && !span && !!fresh?.length && <Card><Pad><Heading>{t('Se calhar gostas disto')}</Heading></Pad><Mosaic posts={fresh.slice(0, 7)} /></Card>}
        <div ref={mark}>{q.isFetchingNextPage && <RowsSkeleton />}</div>
        <Card><Pad><Heading small>{t('Como escolhemos o que te mostramos')}</Heading><Text kind="muted">{t('Os gostos, os comentários e o tempo que passas a ler dizem-nos do que gostas. Podes ver cada assunto, mudá-lo ou começar do zero.')}</Text><div style={{ paddingTop: 12 }}><Line gap={8} wrap><GoButton to="/definicoes/feed">{t('Ver e mudar')}</GoButton><Button onClick={openHidden}>{t('O que escondi')}</Button></Line></div></Pad></Card>
        {!picked && <MyTime />}
        {picked && <div role="toolbar" aria-label={t('O que fazer com os escolhidos')} {...stylex.props(night, s.bar)}><span aria-live="polite" {...stylex.props(s.n)}>{plural(picked.size, 'escolhido', 'escolhidos')}</span><Button small icon={CheckCheck} onClick={() => setPicked(new Set(items?.map((i) => i.id)))}>{t('Todos')}</Button><Button small icon={Download} disabled={!picked.size} onClick={() => download(`lusorae-${kind}.txt`, new Blob([(items ?? []).filter((i) => picked.has(i.id)).map((i) => `[${fullDate(i.at)}] ${[i.reaction && t(REACTION[i.reaction][0]), i.comment?.text, i.post && `${i.post.author.name}: ${about(i.post)}`].filter(Boolean).join(', ')}`).join('\n')], { type: 'text/plain;charset=utf-8' }))}>{t('Guardar em ficheiro')}</Button><Button small variant={kind === 'vistos' ? 'yes' : 'danger'} disabled={!picked.size || clear.isPending} onClick={() => void wipe([...picked])}>{t(w.drop)}</Button></div>}
      </Columns>
    </Page>
  );
}
