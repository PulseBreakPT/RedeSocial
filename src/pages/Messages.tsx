import * as stylex from '@stylexjs/stylex';
import { ArrowLeft, BellOff, CalendarClock, CheckCheck, EllipsisVertical, Link2, Lock, Megaphone, MessageCircle, MessagesSquare, Phone, Pin, SquarePen, Star, Video } from 'lucide-react';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import type { Chat } from '../../core/types';
import { rpc } from '../api/backend';
import { useDo, useGet, useMe } from '../api/queries';
import { call } from '../features/call-state';
import { canCall, ChatInfo, newChat, openStarred, useChatMenu } from '../features/ChatInfo';
import { openScheduled } from '../features/chat-extras';
import { chatFace, chatStatus, draftKey, drafts, gistOf, isOpen, unlocked } from '../features/chat-lib';
import { Unlock } from '../features/chat-tools';
import { NoteFace, openNote } from '../features/Notes';
import { NextPlan, openCallLinks } from '../features/PlannedCalls';
import { Thread } from '../features/Thread';
import { typing } from '../layout/live';
import { Page } from '../layout/Page';
import { t } from '../lib/i18n';
import { ago, firstName, fold, plural } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { Avatar, Button, Card, Empty, Go, GoButton, hideOnPhone, Icon, IconButton, iconLink } from '../ui/controls';
import { hold } from '../ui/gesture';
import { Menu, SearchField } from '../ui/kit';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';
import { toast } from '../ui/toast';

/** `l:nome` é uma lista feita pela pessoa. */
type View = 'todas' | 'porler' | 'grupos' | 'pedidos' | 'arquivo' | 'trancadas' | `l:${string}`;
const s = stylex.create({
  inner: { minHeight: 0, display: 'flex', flexDirection: 'column', paddingInline: 0, paddingBottom: 0 }, innerThread: { paddingTop: { default: 14, [bp.compact]: 0 }, paddingBottom: 0 },
  frame: { flexGrow: 1, flexBasis: 0, minHeight: 0, display: 'grid', gridTemplateColumns: { default: 'clamp(292px, 34%, 400px) minmax(0, 1fr)', [bp.compact]: 'minmax(0, 1fr)' }, gridTemplateRows: 'minmax(0, 1fr)', overflow: 'hidden' }, list: { display: 'flex', flexDirection: 'column', minHeight: 0, borderRightWidth: { default: 1, [bp.compact]: 0 }, borderRightStyle: 'solid', borderRightColor: c.rule }, thread: { minHeight: 0 }, offCompact: { display: { default: null, [bp.compact]: 'none' } },
  searchBox: { paddingBlock: 10, paddingRight: 16, paddingLeft: { default: 40, [bp.phone]: 16 } }, scroll: { overflowY: 'auto', flexGrow: 1, paddingLeft: { default: 30, [bp.phone]: 6 }, paddingRight: 8, paddingBottom: { default: 8, [bp.compact]: 'calc(96px + env(safe-area-inset-bottom))' }, display: 'flex', flexDirection: 'column' },
  row: { display: 'flex', alignItems: 'center', gap: 12, minHeight: 72, minWidth: 0, paddingBlock: 10, paddingInline: 10, borderRadius: 12, flexGrow: 1, flexBasis: 0, backgroundColor: { default: 'transparent', ':hover': c.inset }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 }, on: { backgroundColor: { default: c.hover, ':hover': c.hover } }, item: { position: 'relative', display: 'flex', alignItems: 'center' }, more: { position: 'absolute', right: 6, opacity: 0, pointerEvents: { default: 'auto', '@media (pointer: coarse)': 'none' }, borderRadius: 12, backgroundColor: c.hover }, live: { color: c.live, fontWeight: 600 }, draft: { color: c.danger, fontWeight: 650 }, fresh: { color: c.link, fontWeight: 650 }, body: { flexGrow: 1, minWidth: 0 }, line: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }, name: { fontWeight: 650, fontSize: 15 }, line2: { display: 'block' }, bold: { fontWeight: 750, color: c.ink }, cut: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, sub: { color: c.muted, fontSize: 14 }, when: { flexShrink: 0, display: 'flex', alignItems: 'center', gap: 4, color: c.muted, fontSize: 12 },
  online: { flexShrink: 0, display: 'flex', overflowX: 'auto', scrollbarWidth: 'none', paddingBlock: '2px 10px', paddingLeft: { default: 34, [bp.phone]: 10 }, paddingRight: 12 }, there: { display: 'grid', justifyItems: 'center', gap: 6, width: 110, paddingBlock: '38px 8px', borderRadius: 12, fontSize: 12, fontWeight: 600, color: c.second, backgroundColor: { default: 'transparent', ':hover': c.inset }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 },
  spot: { flexShrink: 0 }, unread: { flexShrink: 0, minWidth: 22, height: 22, paddingInline: 6, borderRadius: 12, backgroundColor: c.solid, color: c.onSolid, fontSize: 12, fontWeight: 700, lineHeight: '22px', textAlign: 'center' }, hush: { backgroundColor: c.muted, color: c.paper }, flat: { borderRadius: { default: 14, [bp.phone]: 0 } }, center: { display: { default: 'grid', [bp.compact]: 'none' }, alignContent: 'center' },
});
const head = stylex.create({
  box: { flexShrink: 0, display: 'flex', alignItems: 'center', gap: { default: 8, [bp.phone]: 2 }, minHeight: 68, paddingInline: { default: 20, [bp.phone]: 6 }, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: c.rule }, back: { display: { default: 'none', [bp.compact]: 'grid' } }, who: { display: 'flex', alignItems: 'center', gap: 12, flexGrow: 1, minWidth: 0, textAlign: 'left', lineHeight: 1.35, borderRadius: 10, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link },
});
/** Topo de uma conversa em página inteira, também usado nos canais das comunidades. */
export function ChatHead({ chat, back, extra }: { chat: Chat | undefined; back: string; extra?: ReactNode }) {
  const menu = useChatMenu(chat), writing = typing.use()[chat?.id ?? ''], busy = !!writing || !!chat?.typing;
  return (
    <header {...stylex.props(head.box)}>
      <Go to={back} aria-label={t('Voltar às conversas')} style={[iconLink, head.back]}><Icon as={ArrowLeft} size={22} /></Go>
      {chat && <><button type="button" aria-label={t('Detalhes de {name}', { name: chat.name })} onClick={() => show((close) => <ChatInfo id={chat.id} onClose={close} />)} {...stylex.props(head.who)}><Avatar who={chatFace(chat)} size={42} square={chat.isGroup} presence={!chat.isGroup} /><span {...stylex.props(s.body)}><strong {...stylex.props(s.name, s.cut, s.line2)}>{chat.name}</strong><span aria-live="polite" style={{ display: 'block' }} {...stylex.props(s.sub, s.cut, (busy || (!chat.isGroup && !chat.secret && chat.people[0]?.online)) && s.live)}>{chatStatus(chat, writing?.who)}</span></span></button>
        {extra}{canCall(chat) && (chat.room ? <Button small variant="primary" icon={Phone} onClick={() => call({ kind: 'chamada', chat: chat.id })}>{t('Entrar na chamada')}</Button> : <><IconButton label={t('Chamada de voz')} icon={Phone} onClick={() => call({ kind: 'chamada', chat: chat.id })} /><IconButton label={t('Videochamada')} icon={Video} onClick={() => call({ kind: 'chamada', chat: chat.id, video: true })} /></>)}<Menu label={t('Opções da conversa')} items={menu} /></>}
    </header>
  );
}
/** As opções aparecem ao passar o rato, ou mantendo o dedo na linha. */
function Row({ chat, on }: { chat: Chat; on: boolean }) {
  const more = useRef<HTMLSpanElement>(null), press = useMemo(() => hold(() => more.current?.querySelector('button')?.click()), []);
  const m = chat.last, me = useMe(), kept = drafts.use()[draftKey(me.id, chat)], draft = !on && !chat.secret && !chat.locked ? kept : undefined, menu = useChatMenu(chat), writing = !!typing.use()[chat.id] || !!chat.typing, from = m && m.kind !== 'sistema' && !m.call ? m.mine ? t('Tu: ') : chat.isGroup ? `${firstName(m.from.name)}: ` : '' : '';
  return (
    <li {...stylex.props(s.item)} {...press}>
      <Go to={`/mensagens/${chat.id}`} aria-current={on ? 'page' : undefined} style={[s.row, on && s.on]}>
        <Avatar who={chatFace(chat)} size={52} square={chat.isGroup} presence={!chat.isGroup} />
        <span {...stylex.props(s.body)}>
          <span {...stylex.props(s.line)}><strong {...stylex.props(s.name, s.cut)}>{chat.secret && <Lock size={13} style={{ display: 'inline', marginRight: 4 }} aria-label={t('Secreta')} />}{chat.kind === 'difusao' && <Megaphone size={13} style={{ display: 'inline', marginRight: 4 }} aria-label={t('Difusão')} />}{chat.name}</strong><span {...stylex.props(s.when, chat.unread > 0 && !chat.muted && s.fresh)}>{chat.muted && <Icon as={BellOff} size={13} />}{chat.pinned && <Icon as={Pin} size={13} />}{m && ago(m.at)}</span></span>
          <span {...stylex.props(s.line)}><span {...stylex.props(s.sub, s.cut, chat.unread > 0 && s.bold, writing && s.live)}>{writing ? t('A escrever…') : draft ? <><span {...stylex.props(s.draft)}>{t('Rascunho:')}</span> {draft}</> : m ? `${from}${m.kind === 'sistema' ? t(m.text) : gistOf(m)}` : t('Ainda sem mensagens')}</span>{chat.unread > 0 && <span aria-label={t('{n} por ler', { n: chat.unread })} {...stylex.props(s.unread, chat.muted && s.hush)}>{chat.mentioned ? '@' : chat.unread}</span>}</span>
        </span>
      </Go><span ref={more} data-junto {...stylex.props(s.more)}><Menu label={t('Opções de {name}', { name: chat.name })} items={menu} size={18} /></span>
    </li>
  );
}
/** As notas dos amigos e quem está cá agora. Uma nota abre-se para responder; uma cara sem nota abre a conversa. */
function Online() {
  const me = useMe(), { data } = useGet('getPeople'), navigate = useNavigate(), list = (data?.filter((p) => p.friendship === 'amigo' && (p.online || p.note)) ?? []).sort((a, b) => (b.note?.at ?? 0) - (a.note?.at ?? 0));
  const open = (who: string) => void rpc('openChat', { who }).then((x) => navigate(`/mensagens/${x.id}`), (e: Error) => toast(e.message));
  return <ul aria-label={t('Notas e amigos online')} {...stylex.props(s.online)}><li {...stylex.props(s.spot)}><button type="button" aria-label={me.note ? t('A tua nota: {text}', { text: me.note.text }) : t('Escrever uma nota')} onClick={() => openNote(me)} {...stylex.props(s.there)}><NoteFace who={me} size={56} hint={t('Nota…')} />{t('A tua nota')}</button></li>{list.map((p) => <li key={p.id} {...stylex.props(s.spot)}><button type="button" aria-label={p.note ? t('Nota de {name}: {text}', { name: p.name, text: p.note.text }) : t('Conversar com {name}, online', { name: p.name })} onClick={() => (p.note ? openNote(p) : open(p.id))} {...stylex.props(s.there)}><NoteFace who={p} size={56} />{firstName(p.name)}</button></li>)}</ul>;
}
export default function Messages() {
  const { id } = useParams(), [params] = useSearchParams(), navigate = useNavigate(), { data: chats, error } = useGet('getChats'), [view, setView] = useState<View>('todas'), [text, setText] = useState(''), open = unlocked.use(), readAll = useDo('readAll', { ok: t('Está tudo lido.') }), { data: later } = useGet('getScheduled');
  const main = chats?.filter((x) => !x.request && !x.archived && !x.locked), n = { porler: main?.filter((x) => x.unread > 0).length ?? 0, pedidos: chats?.filter((x) => x.request).length ?? 0, arquivo: chats?.filter((x) => x.archived && !x.locked).length ?? 0, trancadas: chats?.filter((x) => x.locked).length ?? 0 };
  const lists = [...new Set((main ?? []).flatMap((x) => x.lists))], mine = view.startsWith('l:') ? view.slice(2) : '';
  const list = (view === 'pedidos' ? chats?.filter((x) => x.request) : view === 'arquivo' ? chats?.filter((x) => x.archived && !x.locked) : view === 'trancadas' ? chats?.filter((x) => x.locked) : main?.filter((x) => (view === 'porler' ? x.unread > 0 : view === 'grupos' ? x.isGroup : mine ? x.lists.includes(mine) : true)))?.filter((x) => fold(`${x.name} ${x.people.map((p) => p.name).join(' ')}`).includes(fold(text))), gate = view === 'trancadas' && !isOpen(open);
  return (
    <Page title={t('Mensagens')} actions={<><IconButton label={t('Mensagens com estrela')} icon={Star} style={hideOnPhone} onClick={openStarred} /><Menu label={t('Mais opções das mensagens')} icon={EllipsisVertical} items={() => [{ label: t('Marcar tudo como lido'), icon: CheckCheck, run: () => readAll.mutate(undefined) }, { label: t('Mensagens agendadas'), icon: CalendarClock, ...(later?.length && { note: plural(later.length, 'à espera', 'à espera') }), run: () => openScheduled() }, { label: t('Mensagens com estrela'), icon: Star, run: openStarred }, { label: t('Chamadas por ligação'), icon: Link2, run: openCallLinks }]} /><Button variant="primary" icon={SquarePen} onClick={() => newChat((k) => void navigate(`/mensagens/${k}`))}>{t('Nova')}</Button></>} tabs={[{ id: 'todas', label: t('Todas'), icon: MessagesSquare }, { id: 'porler', label: t('Por ler'), count: n.porler }, { id: 'grupos', label: t('Grupos') }, ...lists.map((k) => ({ id: `l:${k}` as const, label: k })), ...(n.pedidos || view === 'pedidos' ? [{ id: 'pedidos' as const, label: t('Pedidos'), count: n.pedidos }] : []), ...(n.arquivo || view === 'arquivo' ? [{ id: 'arquivo' as const, label: t('Arquivo') }] : []), ...(n.trancadas || view === 'trancadas' ? [{ id: 'trancadas' as const, label: t('Trancadas'), icon: Lock }] : [])]} tab={view} onTab={(v: View) => setView(v)} hideHead={!!id} style={[s.inner, !!id && s.innerThread]}>
      <Card style={[s.frame, !!id && s.flat]}>
        <div {...stylex.props(s.list, !!id && s.offCompact)}>
          <div {...stylex.props(s.searchBox)}><SearchField label={t('Procurar conversa')} value={text} onChange={setText} /></div>
          {view === 'todas' && !text && <Online />}{view === 'todas' && !text && <NextPlan />}
          <div {...stylex.props(s.scroll)}>{error ? <Empty icon={MessageCircle} title={t('Não foi possível abrir')}>{error.message}</Empty> : !list ? <RowsSkeleton /> : gate ? <Unlock /> : list.length ? <ul>{list.map((x) => <Row key={x.id} chat={x} on={x.id === id} />)}</ul> : <Empty icon={MessageCircle} title={text ? t('Nenhuma conversa com esse nome') : view === 'porler' ? t('Leste tudo') : t('Sem conversas')} action={text.trim().length > 1 ? <GoButton to={`/pesquisa?q=${encodeURIComponent(text.trim())}&ver=mensagens`}>{t('Procurar dentro das mensagens')}</GoButton> : view === 'porler' ? <Button onClick={() => setView('todas')}>{t('Ver todas')}</Button> : undefined} />}</div>
        </div>
        <div data-pagina-conversa {...stylex.props(s.thread, !id && s.center)}>{id ? <Thread key={id} id={id} at={params.get('em')} header={(chat) => <ChatHead chat={chat} back="/mensagens" />} /> : <Empty icon={MessagesSquare} title={t('Escolhe uma conversa')}>{t('Ou mete conversa com alguém.')}</Empty>}</div>
      </Card>
    </Page>
  );
}
