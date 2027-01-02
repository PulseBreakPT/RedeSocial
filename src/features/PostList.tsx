import * as stylex from '@stylexjs/stylex';
import { ArrowDown, ArrowUp, Send, TriangleAlert, UsersRound } from 'lucide-react';
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Post } from '../../core/types';
import type { In } from '../api/backend';
import { pages, queryClient, useMe, usePages } from '../api/queries';
import { back, here } from '../lib/back';
import { sessionDraftEpoch } from '../lib/sessionDrafts';
import { callPeople } from '../lib/chamar';
import { t } from '../lib/i18n';
import { calm, plural } from '../lib/util';
import { fresh } from '../layout/live';
import { bp, c, font } from '../theme/tokens.stylex';
import { Button, Card, Empty, GoButton } from '../ui/controls';
import { Line } from '../ui/kit';
import { Faces } from '../ui/Faces';
import { PostSkeleton } from '../ui/Skeleton';
import { chapters } from './Chapters';
import { Suggestions } from './people';
import { PostCard } from './PostCard';

const s = stylex.create({
  columns: { display: 'grid', gridTemplateColumns: { default: 'minmax(0, 1fr) 348px', [bp.medium]: 'minmax(0, 1fr)', [bp.huge]: 'minmax(0, 1fr) 684px' }, alignItems: 'start', flexGrow: 1 }, whole: { gridTemplateColumns: 'minmax(0, 1fr)' },
  feed: { display: 'grid', gap: 'var(--vao)', width: '100%' }, side: { position: 'sticky', columnCount: { default: null, [bp.huge]: 2 }, columnGap: 8, paddingBlock: 0, paddingLeft: 8, display: { default: 'block', [bp.medium]: 'none' } }, end: { paddingBlock: 40, paddingInline: 16, textAlign: 'center', color: c.muted, fontSize: 14 }, endBig: { display: 'block', marginBottom: 4, color: c.ink, fontFamily: font.big, fontSize: 20, fontWeight: 700, letterSpacing: '-.035em' },
  slot: { display: { default: 'grid', ':empty': 'none' }, gap: 'var(--vao)' },
  fresh: { position: 'sticky', zIndex: 6, top: 76, justifySelf: 'center', boxShadow: c.float, borderRadius: 99 },
});
/** A coluna do lado acompanha a leitura, com folga em baixo para o botão das conversas. */
const follow = (el: HTMLElement | null) => { if (!el) return; const set = () => { el.style.top = `${Math.min(112, innerHeight - el.offsetHeight - 56)}px`; }, eye = new ResizeObserver(set); eye.observe(el); addEventListener('resize', set); return () => { eye.disconnect(); removeEventListener('resize', set); }; };
/** Um bloco no meio das publicações, com o mesmo cartão que elas. O que não tiver nada para mostrar não deixa espaço. */
export const Slot = ({ children }: { children: ReactNode }) => <div data-intervalo {...stylex.props(s.slot)}>{children}</div>;
/** Duas colunas em ecrã largo; só o feed nos outros. */
export const Columns = ({ children, side, wide }: { children: ReactNode; side?: ReactNode; /** Páginas de imagens e cartões: ocupam a largura toda. */ wide?: boolean }) => side || wide ? <div data-colunas {...stylex.props(s.columns, wide && s.whole)}><div data-fluxo {...stylex.props(s.feed)}>{children}</div>{side && <div data-sugestoes ref={follow} {...stylex.props(s.side)}>{side}</div>}</div> : <div {...stylex.props(s.feed)}>{children}</div>;
export const Failed = ({ error, retry, busy }: { error: Error; retry?: () => void; busy?: boolean }) => <Card><Empty icon={TriangleAlert} title={t('Não deu para carregar')} action={retry && <Button onClick={retry} disabled={busy}>{t('Tentar outra vez')}</Button>}><span role="alert">{error.message}</span></Empty></Card>;

/** Blocos entre as publicações: o número diz depois de qual aparecem. Se a lista for curta, vão para o fim. */
type Between = Record<number, ReactNode>;
export function PostList({ posts, error, empty, full, extra }: { posts?: Post[]; error?: Error | null; empty: ReactNode; full?: boolean; extra?: Between }) {
  if (error) return <Failed error={error} />; if (!posts) return <PostSkeleton />;
  /* A ligação a uma pessoa diz-se na primeira publicação dela, não em todas. */ const met = new Set<string>(), again = posts.map((p) => { const k = (p.repostOf ?? p).author?.id ?? p.id, was = met.has(k); met.add(k); return was; }), last = posts.length, at = (n: number) => Object.entries(extra ?? {}).map(([k, block]) => Math.min(Number(k), last) === n && <Fragment key={k}>{block}</Fragment>);
  return last ? <>{at(0)}{posts.map((p, i) => <Fragment key={p.id}><PostCard post={p} full={full} again={again[i]} />{at(i + 1)}</Fragment>)}</> : <>{at(0)}<Card>{empty}</Card></>;
}
/** Outra forma de mostrar as publicações, em vez da lista. */
type Draw = ((posts: Post[]) => ReactNode) | undefined;
/** Pede a página seguinte antes de se chegar ao fim. */
export function useMore(q: { hasNextPage: boolean; isFetchingNextPage: boolean; fetchNextPage: () => unknown }, n: number | undefined, margin = '900px', blocked = false) {
  const mark = useRef<HTMLDivElement>(null), { hasNextPage, isFetchingNextPage, fetchNextPage } = q;
  useEffect(() => { const el = mark.current; if (!el || !hasNextPage || isFetchingNextPage || blocked) return; const eye = new IntersectionObserver(([e]) => { if (e?.isIntersecting) void fetchNextPage(); }, { rootMargin: margin }); eye.observe(el); return () => eye.disconnect(); }, [hasNextPage, isFetchingNextPage, fetchNextPage, n, margin, blocked]);
  return mark;
}
/** Se já se tinha visto, na primeira vez que apareceu nesta visita. Depois disso não muda, para a linha não fugir. */
const before = new Map<string, boolean>();
const Endless = ({ q, empty, end, extra: more, draw, since }: { q: ReturnType<typeof usePages>; empty: ReactNode; end?: ReactNode; /** Pode depender do que já chegou, e de já ter chegado tudo. */ extra?: Between | ((list: Post[], done: boolean) => Between); draw?: Draw; since?: boolean }) => {
  const [seek, setSeek] = useState(false), top = useRef<HTMLParagraphElement>(null), posts = q.data?.pages.flatMap((p) => p.items), seen = new Set<string>(), list = posts?.filter((p) => { const k = p.id; return !(since !== undefined && p.status !== 'publicado') && !seen.has(k) && seen.add(k); }), mark = useMore(q, posts?.length, undefined, !!q.error);
  // Depois de recarregar, pede as páginas que faltarem até à publicação onde se estava.
  useEffect(() => { const id = back.to?.post; if (id && list && !list.some((p) => p.id === id) && q.hasNextPage && !q.error && !q.isFetchingNextPage && list.length < 240) void q.fetchNextPage(); }, [posts?.length, q.hasNextPage, q.isFetchingNextPage, q.error]); // eslint-disable-line react-hooks/exhaustive-deps
  const mine = (el: HTMLParagraphElement | null) => { top.current = el; };
  let extra = typeof more === 'function' ? list && more(list, !q.hasNextPage && !q.error) : more; for (const p of list ?? []) if (!before.has(p.id)) before.set(p.id, (p.repostOf ?? p).seen);
  const cut = since ? list?.findIndex((p) => before.get(p.id)) ?? -1 : -1; if (cut > 0) extra = { ...extra, [cut]: <>{extra?.[cut]}<p ref={mine} {...stylex.props(s.end)} style={{ paddingBlock: 16 }}><strong>{t('Daqui para baixo já viste')}</strong></p></> };
  // Retomar onde se ficou: desce até à marca, pedindo as páginas que faltarem.
  const page = q.data?.pages.length ?? 0;
  useEffect(() => { if (!seek || q.isFetchingNextPage) return; if (q.error) { setSeek(false); return; } if (cut > 0) { setSeek(false); top.current?.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); } else if (q.hasNextPage && page < 12) void q.fetchNextPage(); else setSeek(false); }, [seek, cut, page, q.isFetchingNextPage, q.hasNextPage, q.error]); // eslint-disable-line react-hooks/exhaustive-deps
  if (since && !draw && !q.error && (cut > 3 || (cut < 0 && q.hasNextPage && (list?.length ?? 0) > 9))) extra = { ...extra, 1: <>{extra?.[1]}<p style={{ padding: '4px 16px', textAlign: 'center' }}><Button small variant="text" icon={ArrowDown} disabled={seek} onClick={() => setSeek(true)}>{t('Retomar onde fiquei')}</Button></p></> };
  const failed = q.error && <Failed error={q.error} busy={q.isFetching} retry={() => void (q.isFetchNextPageError ? q.fetchNextPage() : q.refetch())} />;
  if (failed && !list?.length) return failed;
  return <>{draw && list?.length ? draw(list) : <PostList posts={list} empty={empty} extra={extra} />}<div ref={mark}>{q.isFetchingNextPage && <PostSkeleton count={1} />}</div>{failed}{!!list?.length && !q.error && !q.hasNextPage && end && <p data-mar="vazio" {...stylex.props(s.end)}>{end}</p>}</>;
};
/** Só confirma novidades depois de uma leitura bem-sucedida do feed que está aberto. */
export const refreshFeed = async (scope?:string,unseen?:boolean) => {
  const queryKey=scope?pages('getFeed',{scope,...(unseen&&{fresh:true})}).queryKey:['posts','getFeed'];
  const filters={queryKey,type:'active' as const,exact:!!scope},active=queryClient.getQueryCache().findAll(filters),q=active[0];
  // O fallback do cabeçalho perto só é inequívoco quando há um único feed ativo.
  if(active.length!==1||!q||q.state.fetchStatus!=='idle')return;
  const epoch=sessionDraftEpoch(),route=here(),updates=q.state.dataUpdateCount;
  try{await queryClient.refetchQueries(filters,{throwOnError:true,cancelRefetch:false});}catch{return;}
  if(epoch!==sessionDraftEpoch()||route!==here()||!q.isActive()||q.state.status!=='success'||q.state.fetchStatus!=='idle'||q.state.dataUpdateCount<=updates)return;
  const received=new Set((q.state.data as {pages:{items:Post[]}[]}|undefined)?.pages.flatMap(p=>p.items.map(i=>i.id)));
  fresh.set(l=>l.filter(k=>!received.has(k.post)));
  scrollTo({top:0,behavior:calm()?'auto':'smooth'});
};
export function Feed({ scope, go, between, unseen }: { scope: string; unseen?: boolean; /** O que entra depois de cada publicação. A primeira é sempre uma publicação, para ser o que se vê ao entrar. */ between?: Between | undefined; /** Abre outro separador do início. */ go?: (scope: string) => void }) {
  const q = usePages('getFeed', { scope, ...(unseen && { fresh: true }) }), waiting = fresh.use(), shown = new Set(q.data?.pages.flatMap((p) => p.items.map((i) => i.id))), unseenNow = waiting.filter(k=>!shown.has(k.post)), news = unseenNow.length > 0, by = [...new Map(unseenNow.map((k) => [k.who.id, k.who])).values()].reverse();
  return <>{news && <Button variant="primary" icon={ArrowUp} style={s.fresh} onClick={()=>void refreshFeed(scope,unseen)} disabled={q.isFetching} progress={q.isRefetching?true:null}><Faces who={by} size={24} on="solid" />{plural(unseenNow.length, 'publicação nova', 'publicações novas')}</Button>}<Endless q={q} since={scope !== 'paraTi'} extra={scope === 'paraTi' && go ? (list, done) => { const all = chapters(list, done, go); for (const [k, block] of Object.entries(between ?? {})) all[Number(k)] = <>{block}{all[Number(k)]}</>; return all; } : scope === 'amigos' ? { 6: <Slot><Suggestions /></Slot> } : scope === 'grupos' ? between : undefined} end={<><strong {...stylex.props(s.endBig)}>{t('Já viste as novidades.')}</strong>{t('Está tudo visto. Vai dar uma volta, que isto não foge.')}</>} empty={unseen ? <Empty icon={UsersRound} title={t('Já viste tudo')}>{t('Está tudo visto. Passa por cá mais logo.')}</Empty> : <FeedEmpty scope={scope} />} /></>;
}
function FeedEmpty({ scope }: { scope: string }) {
  const me = useMe();
  const friends = scope === 'amigos' || scope === 'favoritos' || scope.startsWith('lista:');
  const groups = scope === 'grupos';
  const action = friends ? <GoButton to="/amigos">{t('Encontrar amigos')}</GoButton>
    : <GoButton to={groups ? '/grupos' : '/explorar'}>{groups ? t('Ver comunidades') : t('Explorar')}</GoButton>;
  // Sem ninguém por cá, o que falta é gente: o convite e a primeira publicação estão à mão.
  if (scope === 'paraTi') return <Empty icon={UsersRound} title={t('A casa está pronta, falta a tua gente')} action={<Line gap={8} wrap><Button variant="primary" icon={Send} onClick={() => callPeople(me)}>{t('Chama a tua gente')}</Button><GoButton to="/?publicar=1">{t('Escrever a primeira')}</GoButton></Line>}>
    {t('Manda o convite a três pessoas de quem gostas. Enquanto não chegam, escreve a primeira conversa, para terem ao que responder.')}
  </Empty>;
  return <Empty icon={UsersRound} title={friends || groups ? t('Ainda não há publicações') : t('O Lusorae ainda está sossegado')} action={action}>
    {friends ? t('As publicações das pessoas desta lista vão aparecer aqui.')
      : groups ? t('Entra numa comunidade para acompanhar as conversas.')
      : t('Descobre pessoas e comunidades para seguir.')}
  </Empty>;
}
/** O que uma pesquisa encontra, até ao fim. */
export const Found = ({ input, ...rest }: { input: Omit<In<'getFound'>, 'after'>; empty: ReactNode; end?: string }) => <Endless q={usePages('getFound', input)} {...rest} />;
export const Posts = ({ input, ...rest }: { input: Omit<In<'getPosts'>, 'after'>; empty: ReactNode; end?: string; draw?: Draw }) => <Endless q={usePages('getPosts', input)} {...rest} />;
