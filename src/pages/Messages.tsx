import './inbox.css';
import { CafeSlot } from '../features/CafeSlot';
import { Shortcuts } from '../features/society';
import * as stylex from '@stylexjs/stylex';
import { ArrowDownWideNarrow, BellOff, CalendarClock, CheckCheck, EllipsisVertical, History, Link2, ListChecks, ListPlus, Lock, Megaphone, MessageCircle, MessagesSquare, Pencil, Pin, SquarePen, Star, Trash2, Coffee, UsersRound } from 'lucide-react';
import { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import type { Chat } from '../../core/types';
import { rpc } from '../api/backend';
import { useDo, useGet, useMe } from '../api/queries';
import { ChatDetails, openStarred, useChatMenu } from '../features/ChatInfo';
import { newChat } from '../features/forms';
import { openScheduled } from '../features/chat-extras';
import { openCalls, openList, useListTools } from '../features/msg-extras';
import { useHabit, useWide } from '../lib/view';
import { ChatFace, LastState } from '../features/ChatFace';
import { StoryFace, StoryOpen, useChatReel } from '../features/StoryFace';
import { draftKey, drafts, isOpen, lastLine, unlocked } from '../features/chat-lib';
import { Unlock } from '../features/chat-tools';
import { NoteFace, openNote } from '../features/Notes';
import { NextPlan, openCallLinks } from '../features/PlannedCalls';
import { Near } from '../features/Near';
import { typing } from '../layout/live';
import { Page, type Tab } from '../layout/Page';
import { t } from '../lib/i18n';
import { ago, firstName, fold, plural } from '../lib/util';
import { night } from '../theme/themes';
import { bp, c } from '../theme/tokens.stylex';
import { Button, Card, Empty, Go, GoButton, hideOnPhone, Icon, IconButton } from '../ui/controls';
import { hold } from '../ui/gesture';
import { Chips, Line, Menu, SearchField, Text } from '../ui/kit';
import { RowsSkeleton } from '../ui/Skeleton';
import { toast } from '../ui/toast';
import { Espera } from '../features/montra/gente';

const MessageThread = lazy(() => import('../features/MessageThread'));

type Sort = 'recentes' | 'antigas' | 'porler' | 'nome';
const SORTS: [Sort, string][] = [['recentes', 'Mais recentes primeiro'], ['antigas', 'Mais antigas primeiro'], ['porler', 'Por ler primeiro'], ['nome', 'Por nome']];
/** `l:nome` é uma lista feita pela pessoa. */
type View = 'todas' | 'porler' | 'grupos' | 'pedidos' | 'arquivo' | 'trancadas' | `l:${string}`;
const s = stylex.create({
  inner: { minHeight: 0, display: 'flex', flexDirection: 'column', paddingInline: 0, paddingBottom: 0 }, innerThread: { paddingTop: { default: 14, [bp.compact]: 0 }, paddingBottom: 0 },
  frame: { flexGrow: 1, flexBasis: 0, minHeight: 0, display: 'grid', gridTemplateColumns: { default: 'clamp(300px, 34%, 420px) minmax(0, 1fr)', [bp.compact]: 'minmax(0, 1fr)' }, gridTemplateRows: 'minmax(0, 1fr)', overflow: 'hidden' }, list: { display: 'flex', flexDirection: 'column', minHeight: 0, color: c.ink }, thread: { minHeight: 0 }, offCompact: { display: { default: null, [bp.compact]: 'none' } },
  searchBox: { paddingBlock: 10, paddingRight: 16, paddingLeft: { default: 40, [bp.phone]: 16 } }, scroll: { overflowY: 'auto', flexGrow: 1, paddingLeft: { default: 30, [bp.phone]: 6 }, paddingRight: 8, paddingBottom: { default: 8, [bp.compact]: 'calc(96px + env(safe-area-inset-bottom))' }, display: 'flex', flexDirection: 'column' },
  row: { display: 'flex', alignItems: 'center', gap: 12, minHeight: 84, minWidth: 0, paddingBlock: 10, paddingInline: 12, borderRadius: 16, flexGrow: 1, flexBasis: 0, backgroundColor: { default: 'transparent', ':hover': c.inset }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 }, on: { backgroundColor: { default: c.hover, ':hover': c.hover } }, item: { position: 'relative', display: 'flex', alignItems: 'center' }, more: { position: 'absolute', right: 6, opacity: 0, pointerEvents: { default: 'auto', '@media (pointer: coarse)': 'none' }, borderRadius: 12, backgroundColor: c.hover }, live: { color: c.live, fontWeight: 600 }, draft: { color: c.danger, fontWeight: 600 }, fresh: { color: c.link, fontWeight: 600 }, body: { flexGrow: 1, minWidth: 0 }, line: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, name: { fontWeight: 600, fontSize: 16 }, bold: { fontWeight: 700, color: c.ink }, cut: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, sub: { color: c.muted, fontSize: 14 }, when: { flexShrink: 0, display: 'flex', alignItems: 'center', gap: 4, color: c.muted, fontSize: 12 },
  online: { flexShrink: 0, display: 'flex', overflowX: 'auto', scrollbarWidth: 'none', paddingBlock: '2px 10px', paddingLeft: { default: 34, [bp.phone]: 10 }, paddingRight: 12 }, there: { display: 'grid', justifyItems: 'center', gap: 8, width: 110, paddingBlock: '38px 8px', borderRadius: 12, fontSize: 12, fontWeight: 600, color: c.second, backgroundColor: { default: 'transparent', ':hover': c.inset }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 },
  spot: { flexShrink: 0 }, unread: { flexShrink: 0, minWidth: 22, height: 22, paddingInline: 6, borderRadius: 99, backgroundColor: c.solid, color: c.onSolid, fontSize: 12, fontWeight: 700, lineHeight: '22px', textAlign: 'center' }, hush: { backgroundColor: c.muted, color: c.paper }, flat: { borderRadius: { default: 16, [bp.phone]: 0 } }, center: { display: { default: 'grid', [bp.compact]: 'none' }, alignContent: 'center' },
});
/** As opções aparecem ao passar o rato, ou mantendo o dedo na linha. */
function Row({ chat, on, pick }: { chat: Chat; on: boolean; /** Está-se a escolher várias. */ pick?: { on: boolean; flip: () => void } | undefined }) {
  const more = useRef<HTMLSpanElement>(null), press = useMemo(() => hold(() => more.current?.querySelector('button')?.click()), []);
  const m = chat.last, me = useMe(), kept = drafts.use()[draftKey(me.id, chat)], draft = !on && !chat.secret && !chat.locked ? kept : undefined, menu = useChatMenu(chat), writing = !!typing.use()[chat.id] || !!chat.typing, reel = useChatReel(chat);
  return (
    <li data-nova-mensagem={(chat.unread > 0 && !chat.muted) || undefined} {...stylex.props(s.item)} {...(!pick && press)}>{pick && <input type="checkbox" aria-label={t('Escolher {name}', { name: chat.name })} checked={pick.on} onChange={pick.flip} style={{ width: 22, height: 22, marginLeft: 8, flexShrink: 0 }} />}
      <Go to={`/mensagens/${chat.id}`} {...(pick && { onClick: (e: React.MouseEvent) => { e.preventDefault(); pick.flip(); } })} aria-current={on ? 'page' : undefined} style={[s.row, on && s.on]}>
        {reel ? <StoryFace chat={chat} reel={reel} /> : <ChatFace chat={chat} size={60} presence />}
        <span {...stylex.props(s.body)}>
          <span {...stylex.props(s.line)}><strong {...stylex.props(s.name, s.cut)}>{chat.secret && <Lock size={13} style={{ display: 'inline', marginRight: 4 }} aria-label={t('Secreta')} />}{chat.kind === 'difusao' && <Megaphone size={13} style={{ display: 'inline', marginRight: 4 }} aria-label={t('Difusão')} />}{chat.name}</strong><span {...stylex.props(s.when, chat.unread > 0 && !chat.muted && s.fresh)}>{chat.muted && <Icon as={BellOff} size={13} />}{chat.pinned && <Icon as={Pin} size={13} />}{m && ago(m.at)}</span></span>
          <span {...stylex.props(s.line)}><span {...stylex.props(s.sub, s.cut, chat.unread > 0 && s.bold, writing && s.live)}>{writing ? t('A escrever…') : draft ? <><span {...stylex.props(s.draft)}>{t('Rascunho:')}</span> {draft}</> : chat.owed ? <><span {...stylex.props(s.draft)}>{t('Por responder:')}</span> {lastLine(chat)}</> : lastLine(chat)}</span>{chat.unread > 0 && <span aria-label={t('{n} por ler', { n: chat.unread })} {...stylex.props(s.unread, chat.muted && s.hush)}>{chat.mentioned ? '@' : chat.unread}</span>}{!writing && !draft && <LastState chat={chat} />}</span>
        </span>
      </Go>{!pick && reel && <StoryOpen reel={reel} />}{!pick && <span ref={more} data-junto {...stylex.props(s.more)}><Menu label={t('Opções de {name}', { name: chat.name })} items={menu} size={18} /></span>}
    </li>
  );
}
/** As notas dos amigos e quem está cá agora. Uma nota abre-se para responder; uma cara sem nota abre a conversa. */
function Online() {
  const me = useMe(), { data } = useGet('getPeople'), navigate = useNavigate(), list = (data?.filter((p) => p.friendship === 'amigo' && (p.online || p.note)) ?? []).sort((a, b) => (b.note?.at ?? 0) - (a.note?.at ?? 0));
  const open = (who: string) => void rpc('openChat', { who }).then((x) => navigate(`/mensagens/${x.id}`), (e: Error) => toast(e.message));
  return <ul data-notas-caixa aria-label={t('Notas e amigos que estão por cá')} {...stylex.props(s.online)}><li {...stylex.props(s.spot)}><button type="button" aria-label={me.note ? t('A tua nota: {text}', { text: me.note.text }) : t('Escrever uma nota')} onClick={() => openNote(me)} {...stylex.props(s.there)}><NoteFace who={me} size={64} hint={t('Nota…')} />{t('A tua nota')}</button></li>{list.map((p) => <li key={p.id} {...stylex.props(s.spot)}><button type="button" aria-label={p.note ? t('Nota de {name}: {text}', { name: p.name, text: p.note.text }) : t('Falar com {name}, que está por cá', { name: p.name })} onClick={() => (p.note ? openNote(p) : open(p.id))} {...stylex.props(s.there)}><NoteFace who={p} size={64} />{firstName(p.name)}</button></li>)}</ul>;
}
export default function Messages() {
  const { data: invites } = useGet('chatInvites'), answer = useDo('answerGroupChat'), { id } = useParams(), [params] = useSearchParams(), navigate = useNavigate(), { data: chats, error, refetch, isFetching } = useGet('getChats'), [view, setView] = useState<View>('todas'), [text, setText] = useState(''), open = unlocked.use(), readAll = useDo('readAll', { ok: t('Está tudo lido.') }), { data: later } = useGet('getScheduled'), /* A próxima chamada marcada fica por cima da lista: espera-se por ela, para a lista não saltar depois. */ planned = useGet('getPlans').isFetched, [sort, setSort] = useHabit<Sort>('conversas-ordem', 'recentes', ['recentes', 'antigas', 'porler', 'nome']), [picked, setPicked] = useState<string[]>(), many = useDo('manyChats', { done: () => setPicked(undefined) }), lost = useListTools(() => setView('todas'));
  const main = chats?.filter((x) => !x.request && !x.archived && !x.locked), n = { porler: main?.filter((x) => x.unread > 0).length ?? 0, pedidos: chats?.filter((x) => x.request).length ?? 0, arquivo: chats?.filter((x) => x.archived && !x.locked).length ?? 0, trancadas: chats?.filter((x) => x.locked).length ?? 0 };
  const lists = [...new Set((main ?? []).flatMap((x) => x.lists))], mine = view.startsWith('l:') ? view.slice(2) : '';
  const raw = (view === 'pedidos' ? chats?.filter((x) => x.request) : view === 'arquivo' ? chats?.filter((x) => x.archived && !x.locked) : view === 'trancadas' ? chats?.filter((x) => x.locked) : main?.filter((x) => (view === 'porler' ? x.unread > 0 : view === 'grupos' ? x.isGroup : mine ? x.lists.includes(mine) : true)))?.filter((x) => fold(`${x.name} ${x.people.map((p) => p.name).join(' ')}`).includes(fold(text))), list = raw && sort !== 'recentes' ? [...raw].sort((a, b) => (sort === 'nome' ? a.name.localeCompare(b.name, 'pt') : sort === 'antigas' ? (a.last?.at ?? 0) - (b.last?.at ?? 0) : Number(b.unread > 0) - Number(a.unread > 0))) : raw, flip = (k: string) => setPicked((l) => (l?.includes(k) ? l.filter((x) => x !== k) : [...l ?? [], k])), act = (what: 'arquivar' | 'desarquivar' | 'silenciar' | 'ouvir' | 'ler') => picked?.length && many.mutate({ ids: picked, do: what }, { onSuccess: (r) => toast(plural(r.n, 'conversa tratada.', 'conversas tratadas.')) }), gate = view === 'trancadas' && !isOpen(open);
  const [aside, setAside] = useHabit<'sim' | 'nao'>('conversa-detalhes', 'sim', ['sim', 'nao']), roomy = useWide(1280), wide = useWide(761), third = !!id && roomy && aside === 'sim';
  const extras = <Menu label={t('Mais opções das mensagens')} icon={EllipsisVertical} items={() => [{ label: t('Marcar tudo como lido'), icon: CheckCheck, run: () => readAll.mutate(undefined) }, { label: t('Café?'), note: t('Pergunta a quem quiseres, sem combinar nada antes'), icon: Coffee, run: () => void import('../features/Cafe').then((m) => m.openCafe()) }, { label: t('Mensagens agendadas'), icon: CalendarClock, ...(later?.length && { note: plural(later.length, 'à espera', 'à espera') }), run: () => openScheduled() }, { label: t('Mensagens com estrela'), icon: Star, run: openStarred }, { label: t('Chamadas por ligação'), icon: Link2, run: openCallLinks }, { label: t('Histórico de chamadas'), icon: History, run: openCalls }]} />, start = () => newChat((k) => void navigate(`/mensagens/${k}`));
  const tools = <><IconButton label={t('Mensagens com estrela')} icon={Star} style={hideOnPhone} onClick={openStarred} />{extras}<Button variant="primary" icon={SquarePen} onClick={start}>{t('Nova conversa')}</Button></>, tabs: Tab<View>[] = [{ id: 'todas', label: t('Todas'), icon: MessagesSquare }, { id: 'porler', label: t('Por ler'), count: n.porler }, { id: 'grupos', label: t('Grupos') }, ...lists.map((k) => ({ id: `l:${k}` as const, label: k })), ...(n.pedidos || view === 'pedidos' ? [{ id: 'pedidos' as const, label: t('Pedidos'), count: n.pedidos }] : []), ...(n.arquivo || view === 'arquivo' ? [{ id: 'arquivo' as const, label: t('Arquivo') }] : []), ...(n.trancadas || view === 'trancadas' ? [{ id: 'trancadas' as const, label: t('Trancadas'), icon: Lock }] : [])];
  return (
    <Page title={t('Mensagens')} actions={tools} tabs={tabs} tab={view} onTab={(v: View) => setView(v)} hideHead={!!id} bare style={[s.inner, !!id && s.innerThread]}>
      <Card data-peca="caixa" style={[s.frame, !!id && s.flat]} data-tres={third ? '' : undefined}>
        <div data-caixa {...stylex.props(wide && night, s.list, !!id && s.offCompact)}>
          <div data-topo-caixa {...stylex.props(night)}><div className="i-topo"><h1>{t('Mensagens')}</h1>{extras}<IconButton label={t('Nova conversa')} icon={SquarePen} onClick={start} /></div>
          <div {...stylex.props(s.searchBox)}><Line gap={4}><SearchField label={t('Procurar conversa')} value={text} onChange={setText} /><Menu label={t('Ordenar e arrumar')} icon={ArrowDownWideNarrow} items={[...SORTS.map(([id2, label]) => ({ label: t(label), on: sort === id2, run: () => setSort(id2) })), !!list?.length && !gate && view !== 'pedidos' && { label: picked ? t('Deixar de escolher') : t('Escolher várias'), icon: ListChecks, run: () => setPicked(picked ? undefined : []) }, { label: t('Nova lista'), icon: ListPlus, run: () => openList(undefined, (k) => setView(`l:${k}`)) }, !!mine && { label: t('Editar a lista {name}', { name: mine }), icon: Pencil, run: () => openList(mine, (k) => setView(`l:${k}`)) }, !!mine && { label: t('Apagar a lista {name}', { name: mine }), icon: Trash2, danger: true, run: () => void lost.drop(mine) }]} /></Line><div className="i-vistas"><Chips row label={t('Que conversas mostrar')} value={view} onChange={(v: View) => setView(v)} options={tabs.map((k) => [k.id, k.count ? `${k.label} (${k.count})` : k.label] as const)} /></div>{picked && <div style={{ marginTop: 10 }}><Line gap={8} wrap><Text as="span" kind="small">{picked.length ? t('{n} escolhidas', { n: picked.length }) : t('Toca nas conversas')}</Text><Button small disabled={!picked.length} onClick={() => act(view === 'arquivo' ? 'desarquivar' : 'arquivar')}>{view === 'arquivo' ? t('Tirar do arquivo') : t('Arquivar')}</Button><Button small disabled={!picked.length} onClick={() => act(chats?.filter((k) => picked.includes(k.id)).every((k) => k.muted) ? 'ouvir' : 'silenciar')}>{picked.length && chats?.filter((k) => picked.includes(k.id)).every((k) => k.muted) ? t('Voltar a avisar') : t('Silenciar')}</Button><Button small disabled={!picked.length} onClick={() => act('ler')}>{t('Marcar como lidas')}</Button></Line></div>}</div>
          {view === 'todas' && !text && <Online />}</div>
          <div data-lista-conversas {...stylex.props(s.scroll)}>{invites?.map(c=><div key={c.id} style={{padding:16}}><p>{c.owner.name} convidou-te para {c.name}</p><Line gap={8}>{[true,false].map(on=><Button key={String(on)} small disabled={answer.isPending} onClick={()=>answer.mutate({id:c.id,on})}>{on?'Entrar':'Recusar'}</Button>)}</Line></div>)}{error ? <Empty icon={MessageCircle} title={t('Não deu para abrir')} action={<Button disabled={isFetching} onClick={() => void refetch({ cancelRefetch: false })}>{t('Tentar outra vez')}</Button>}><span role="alert">{error.message}</span></Empty> : !list || !planned ? <RowsSkeleton /> : gate ? <Unlock /> : list.length ? <>{view === 'todas' && !text && <NextPlan />}{view === 'todas' && !text && <CafeSlot />}<ul data-linhas-caixa>{list.map((x) => <Row key={x.id} chat={x} on={x.id === id} pick={picked && { on: picked.includes(x.id), flip: () => flip(x.id) }} />)}</ul></> : <Empty icon={MessageCircle} title={text ? t('Não tens conversas com esse nome') : view === 'porler' ? t('Não te falta ler nada') : t('Ainda não tens conversas')} action={text.trim().length > 1 ? <GoButton to={`/pesquisa?q=${encodeURIComponent(text.trim())}&ver=mensagens`}>{t('Procurar no que foi dito')}</GoButton> : view === 'porler' ? <Button onClick={() => setView('todas')}>{t('Ver todas')}</Button> : undefined} />}</div>
        </div>
        <div data-pagina-conversa data-nenhuma={id ? undefined : ''} {...stylex.props(s.thread, !id && s.center)}>{id ? <Suspense fallback={<RowsSkeleton />}><MessageThread key={id} id={id} at={params.get('em')} info={() => { if (innerWidth < 1280) return false; setAside(aside === 'sim' ? 'nao' : 'sim'); return true; }} /></Suspense> : <Empty icon={MessagesSquare} title={t('Com quem queres falar?')}>{t('Escolhe uma conversa ou começa outra.')}</Empty>}{!id && <Shortcuts list={[[SquarePen, t('Nova conversa'), start], [Coffee, t('Café?'), () => void import('../features/Cafe').then((m) => m.openCafe())], [UsersRound, t('Ver amigos'), () => void navigate('/amigos')]]} />}{!id && <Espera chats={chats} go={(k) => void navigate(`/mensagens/${k}`)} />}{!id && <Near title={t('Estão por cá agora')} pick={(who) => void rpc('openChat', { who }).then((x) => navigate(`/mensagens/${x.id}`), (e: Error) => toast(e.message))} />}</div>
        {third && <aside className="x-lado" aria-label={t('Detalhes da conversa')}><ChatDetails key={id} id={id} onClose={() => {}} /></aside>}
      </Card>
    </Page>
  );
}
