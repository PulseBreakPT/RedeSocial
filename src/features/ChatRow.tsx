// A lista das conversas: as linhas, as fixadas, os pedidos, os convites e as notas dos amigos.
import * as stylex from '@stylexjs/stylex';
import { Archive, ArchiveRestore, BellOff, Check, CheckCheck, ChevronRight, Lock, MailOpen, Megaphone, Pencil, Plus, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import type { Chat, Person } from '../../core/types';
import { rpc } from '../api/backend';
import { fire, useDo, useGet, useMe } from '../api/queries';
import { typing } from '../layout/live';
import { t } from '../lib/i18n';
import { ago, firstName, plural } from '../lib/util';
import { c } from '../theme/tokens.stylex';
import { Avatar, Button, Go, Icon, IconButton } from '../ui/controls';
import { Faces } from '../ui/Faces';
import { both, hold, swipeSides, type Side } from '../ui/gesture';
import { Menu } from '../ui/kit';
import { toast } from '../ui/toast';
import { ChatFace, LastIcon, LastState } from './ChatFace';
import { useChatMenu } from './ChatInfo';
import { chatFace, chatNews, chatStatus, draftKey, drafts, lastLine, stamp } from './chat-lib';
import { openNote } from './Notes';
import { GroupRing, StoryFace, StoryOpen, GroupOpen, useChatReel } from './StoryFace';

const s = stylex.create({ focus: { outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 } });
type Pick = { on: boolean; flip: () => void };
const read = (chat: Chat) => (chat.unread ? fire('manyChats', { ids: [chat.id], do: 'ler' }) : fire('setChat', { id: chat.id, unread: true }));
const unread = (chat: Chat) => (chat.unread > 0 ? <b className="i-conta" data-calada={chat.muted || undefined} aria-label={t('{n} por ler', { n: chat.unread })}>{chat.mentioned ? '@' : Math.min(chat.unread, 99)}</b> : null);
/** Arquiva ou tira do arquivo, com volta atrás. Se não resultar, `undo` repõe a linha no sítio. */
function useShelf(chat: Chat, undo?: () => void) {
  const set = useDo('setChat');
  return () => set.mutate({ id: chat.id, archived: !chat.archived }, { onError: () => undo?.(), onSuccess: () => toast(chat.archived ? t('Voltou às conversas.') : t('Conversa arquivada.'), { action: { label: t('Voltar atrás'), run: () => fire('setChat', { id: chat.id, archived: chat.archived }) } }) });
}
const Marks = ({ chat }: { chat: Chat }) => <>{chat.secret && <Lock size={13} aria-label={t('Secreta')} />}{chat.kind === 'difusao' && <Megaphone size={13} aria-label={t('Difusão')} />}{chat.muted && <BellOff size={13} aria-label={t('Silenciada')} />}</>;

/** Com o rato, as ações aparecem na linha; com o dedo, desliza-se para os lados ou mantém-se premido para o menu. */
export function ChatRow({ chat, on, pick }: { chat: Chat; on: boolean; /** Está-se a escolher várias. */ pick?: Pick | undefined }) {
  const me = useMe(), kept = drafts.use()[draftKey(me.id, chat)], draft = !on && !chat.secret && !chat.locked ? kept : undefined, menu = useChatMenu(chat), now = typing.use()[chat.id], writing = !!now || !!chat.typing, news = chatNews(chat), reel = useChatReel(chat), fresh = chat.unread > 0;
  const line = useRef<HTMLDivElement>(null), more = useRef<HTMLSpanElement>(null), [side, setSide] = useState<Side>(), shelve = useShelf(chat, () => { if (line.current) line.current.style.translate = ''; }), act = useRef<(to: Side) => void>(() => {});
  useEffect(() => { act.current = (to) => (to === 'direita' ? read(chat) : shelve()); });
  const touch = useMemo(() => both(swipeSides((to) => act.current(to), setSide), hold(() => more.current?.querySelector('button')?.click())), []);
  return (
    <li className="i-linha" data-nova-mensagem={(fresh && !chat.muted) || undefined} data-puxa={side}>
      {side && <span className="i-atras" aria-hidden><Icon as={side === 'direita' ? (fresh ? CheckCheck : MailOpen) : chat.archived ? ArchiveRestore : Archive} size={24} />{side === 'direita' ? (fresh ? t('Lida') : t('Por ler')) : chat.archived ? t('Repor') : t('Arquivar')}</span>}
      <div ref={line} className="i-corre" {...(!pick && { 'data-sem-gesto': '', ...touch })}>
        {pick && <input type="checkbox" aria-label={t('Escolher {name}', { name: chat.name })} checked={pick.on} onChange={pick.flip} />}
        <Go to={`/mensagens/${chat.id}`} {...(pick && { onClick: (e: MouseEvent) => { e.preventDefault(); pick.flip(); } })} aria-current={on ? 'page' : undefined} style={s.focus}>
          {reel ? <StoryFace chat={chat} reel={reel} /> : chat.stories ? <GroupRing seen={chat.stories.seen}><ChatFace chat={chat} size={40} /></GroupRing> : <ChatFace chat={chat} size={48} presence />}
          <span className="i-diz"><span className="i-nome"><strong>{chat.name}</strong><Marks chat={chat} /></span>
            <span className="i-fala" data-viva={writing || undefined}>{writing ? (chat.isGroup ? chatStatus(chat, now) : t('A escrever…')) : draft ? <><Pencil size={14} aria-hidden /><em>{t('Rascunho:')}</em> {draft}</> : <>{(news || chat.owed) && <em data-deve data-perdida={!!chat.missed || undefined}>{news || t('Por responder')}</em>}<LastIcon chat={chat} />{lastLine(chat)}</>}</span></span>
          <span className="i-fim">{chat.last && <time dateTime={new Date(chat.last.at).toISOString()} data-dica={ago(chat.last.at)}>{stamp(chat.last.at)}</time>}{unread(chat) ?? (!writing && !draft ? <LastState chat={chat} /> : null)}</span>
        </Go>
        {!pick && reel && <StoryOpen reel={reel} />}{!pick && !reel && chat.stories && <GroupOpen chat={chat} />}
        {!pick && <span ref={more} data-junto className="i-gestos"><Menu label={t('Opções de {name}', { name: chat.name })} items={menu} size={18} /><IconButton label={fresh ? t('Marcar como lida') : t('Marcar como não lida')} icon={fresh ? CheckCheck : MailOpen} size={18} onClick={() => read(chat)} />{!chat.group && <IconButton label={chat.archived ? t('Tirar do arquivo') : t('Arquivar')} icon={chat.archived ? ArchiveRestore : Archive} size={18} onClick={shelve} />}</span>}
      </div>
    </li>
  );
}
/** As que se fixaram no topo: a cara em grande, sempre no mesmo sítio. */
export const Pinned = ({ list, at }: { list: Chat[]; at: string | undefined }) => <ul className="i-fixas" aria-label={t('Conversas fixadas')}>{list.map((x) => <PinnedOne key={x.id} chat={x} on={x.id === at} />)}</ul>;
function PinnedOne({ chat, on }: { chat: Chat; on: boolean }) {
  const more = useRef<HTMLSpanElement>(null), press = useMemo(() => hold(() => more.current?.querySelector('button')?.click()), []), menu = useChatMenu(chat), reel = useChatReel(chat), writing = !!typing.use()[chat.id] || !!chat.typing;
  return <li {...press}><Go to={`/mensagens/${chat.id}`} aria-current={on ? 'page' : undefined} style={s.focus}><span className="i-cara">{reel ? <StoryFace chat={chat} reel={reel} /> : chat.stories ? <GroupRing seen={chat.stories.seen}><ChatFace chat={chat} size={40} /></GroupRing> : <ChatFace chat={chat} size={48} presence />}{unread(chat)}</span><strong>{chat.isGroup ? chat.name : firstName(chat.name)}</strong><small data-viva={writing || undefined}>{writing ? t('A escrever…') : chat.last ? stamp(chat.last.at) : ''}</small></Go><span ref={more} data-junto className="i-gestos"><Menu label={t('Opções de {name}', { name: chat.name })} items={menu} size={18} /></span></li>;
}

/** Quem ainda não conheço quer falar comigo: uma linha só, que leva aos pedidos. */
export function Asks({ list, open }: { list: Chat[]; open: () => void }) {
  const names = list.slice(0, 2).map((k) => firstName(k.name)), more = list.length - names.length;
  return <button type="button" className="i-pedem" onClick={open}><Faces who={list.map((k) => ({ ...chatFace(k), id: k.id }))} size={40} on="deck" /><span><strong>{t('Pedidos de conversa')}</strong><small>{more > 0 ? t('{names} e mais {n} querem falar contigo', { names: names.join(', '), n: more }) : list.length > 1 ? t('{a} e {b} querem falar contigo', { a: names[0]!, b: names[1]! }) : t('{name} quer falar contigo', { name: names[0]! })}</small></span><b className="i-conta">{list.length}</b><Icon as={ChevronRight} size={18} /></button>;
}
const Card = ({ face, title, sub, when, to, on, said, children }: { face: ReactNode; title: string; sub?: string | undefined; when?: string | undefined; to?: string; on?: boolean; said?: string; children: ReactNode }) => {
  const top = <>{face}<span className="i-diz"><strong>{title}</strong>{sub && <small>{sub}</small>}</span>{when && <time>{when}</time>}</>;
  return <li className="i-pedido">{to ? <Go to={to} aria-current={on ? 'page' : undefined} style={s.focus}>{top}</Go> : <div>{top}</div>}{said && <p>{said}</p>}<div>{children}</div></li>;
};
/** Um pedido: quem é, o que temos em comum, o que disse, e a resposta à largura toda. */
export function AskCard({ chat, on }: { chat: Chat; on: boolean }) {
  const go = useDo('answerRequest'), navigate = useNavigate(), p = chat.people[0], x = chat.meet, same = x?.mutual ?? p?.mutual ?? 0;
  const about = same ? plural(same, 'amigo em comum', 'amigos em comum') : x?.groups.length ? t('Também está em {names}', { names: x.groups.join(', ') }) : p ? [p.work, p.city].filter(Boolean).join(', ') || `@${p.handle}` : '';
  return <Card face={<ChatFace chat={chat} size={48} />} title={chat.name} sub={about} when={chat.last && stamp(chat.last.at)} to={`/mensagens/${chat.id}`} on={on} said={lastLine(chat)}><Button variant="yes" icon={Check} disabled={go.isPending} onClick={() => go.mutate({ id: chat.id, on: true }, { onSuccess: () => void navigate(`/mensagens/${chat.id}`) })}>{t('Aceitar')}</Button><Button variant="secondary" icon={X} disabled={go.isPending} onClick={() => go.mutate({ id: chat.id, on: false })}>{t('Recusar')}</Button></Card>;
}
/** Convites para grupos: também esperam por um sim ou por um não. */
export function Invites() {
  const { data } = useGet('chatInvites'), go = useDo('answerGroupChat');
  return data?.length ? <ul className="i-pedidos">{data.map((k) => <Card key={k.id} face={<Avatar who={k.owner} size={48} />} title={k.name ?? t('Grupo')} sub={t('{name} convidou-te para este grupo', { name: firstName(k.owner.name) })}><Button variant="yes" icon={Check} disabled={go.isPending} onClick={() => go.mutate({ id: k.id, on: true })}>{t('Entrar')}</Button><Button variant="secondary" icon={X} disabled={go.isPending} onClick={() => go.mutate({ id: k.id, on: false })}>{t('Recusar')}</Button></Card>)}</ul> : null;
}

/** As notas dos amigos e quem está cá agora. Uma nota abre-se para responder; uma cara sem nota abre a conversa. */
export function Notas() {
  const me = useMe(), { data } = useGet('getPeople'), navigate = useNavigate(), list = data?.filter((p) => p.friendship === 'amigo' && (p.online || p.note)) ?? [], said = list.filter((p) => p.note).sort((a, b) => b.note!.at - a.note!.at), here = list.filter((p) => !p.note);
  const open = (who: string) => void rpc('openChat', { who }).then((x) => navigate(`/mensagens/${x.id}`), (e: Error) => toast(e.message));
  const tile = (p: Person, name: string) => <><span className="i-dita">{p.note?.text}</span><span className="i-quem"><Avatar who={p} size={28} presence={p !== me} /><b>{name}</b></span></>;
  return <ul data-notas-caixa aria-label={t('Notas e amigos que estão por cá')}>
    <li><button type="button" className="i-nota" data-vazia={me.note ? undefined : ''} aria-label={me.note ? t('A tua nota: {text}', { text: me.note.text }) : t('Escrever uma nota')} onClick={() => openNote(me)}>{me.note ? tile(me, t('Tu')) : <><span className="i-dita">{t('Deixa uma nota aos teus amigos')}</span><span className="i-quem"><i><Icon as={Plus} size={18} /></i><b>{t('A tua nota')}</b></span></>}</button></li>
    {said.map((p) => <li key={p.id}><button type="button" className="i-nota" aria-label={t('Nota de {name}: {text}', { name: p.name, text: p.note!.text })} onClick={() => openNote(p)}>{tile(p, firstName(p.name))}</button></li>)}
    {here.map((p) => <li key={p.id}><button type="button" className="i-ca" aria-label={t('Falar com {name}, que está por cá', { name: p.name })} onClick={() => open(p.id)}><Avatar who={p} size={48} presence /><b>{firstName(p.name)}</b></button></li>)}
  </ul>;
}
