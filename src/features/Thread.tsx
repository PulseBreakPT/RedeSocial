import * as stylex from '@stylexjs/stylex';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CheckCheck, Heart, ImagePlus, SendHorizontal } from 'lucide-react';
import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { q, useSend } from '../api/queries';
import { markChatRead, sendMessage, setMessageLike } from '../api/server';
import type { Chat, Message } from '../api/types';
import { ago, clock, dayLabel, readPhoto, sameDay } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { Avatar, Empty, Icon, IconButton, inputStyle } from '../ui/controls';
import { RowsSkeleton } from '../ui/Skeleton';
import { toast } from '../ui/toast';

const blink = stylex.keyframes({ '0%, 60%, 100%': { opacity: 0.3 }, '30%': { opacity: 1 } });
const s = stylex.create({
  root: { display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 },
  head: { flexShrink: 0 },
  scroll: { flexGrow: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', display: 'flex', flexDirection: 'column', paddingInline: { default: 20, [bp.phone]: 12 }, paddingBlock: 16 },
  compact: { paddingInline: 12, paddingBlock: 12 },
  push: { flexGrow: 1 },
  day: { alignSelf: 'center', marginBlock: 14, paddingBlock: 3, paddingInline: 11, borderRadius: 20, backgroundColor: c.inset, color: c.muted, fontSize: 12, fontWeight: 600 },
  line: { display: 'flex', alignItems: 'flex-end', gap: 8, marginTop: 2 },
  first: { marginTop: 12 },
  mineLine: { flexDirection: 'row-reverse' },
  gutter: { width: 30, flexShrink: 0 },
  stack: { display: 'grid', justifyItems: 'start', maxWidth: 'min(78%, 560px)' },
  mineStack: { justifyItems: 'end' },
  who: { paddingInline: 13, fontSize: 12, fontWeight: 650, color: c.muted },
  bubble: { position: 'relative', overflow: 'hidden', borderRadius: 18, backgroundColor: c.hover, color: c.ink, fontSize: 15, lineHeight: 1.42 },
  theirs: { borderBottomLeftRadius: 5 },
  mine: { backgroundColor: c.solid, color: c.onSolid, borderBottomRightRadius: 5 },
  text: { paddingBlock: 9, paddingInline: 13, whiteSpace: 'pre-line' },
  photo: { width: 260, maxHeight: 320, objectFit: 'cover' },
  foot: { display: 'flex', alignItems: 'center', gap: 5, minHeight: 20, paddingInline: 6, color: c.muted, fontSize: 12 },
  like: { display: 'grid', placeItems: 'center', width: 32, height: 32, borderRadius: '50%', color: c.muted, opacity: { default: 0.55, ':hover': 1, ':focus-visible': 1 }, backgroundColor: { default: 'transparent', ':hover': c.hover } },
  liked: { color: c.like, opacity: 1 },
  read: { color: c.link },
  dots: { display: 'flex', gap: 5, paddingBlock: 14, paddingInline: 15 },
  dot: { width: 7, height: 7, borderRadius: '50%', backgroundColor: c.muted, animationName: blink, animationDuration: '1.2s', animationIterationCount: 'infinite' },
  delay: (ms: number) => ({ animationDelay: `${ms}ms` }),
  form: { flexShrink: 0, display: 'flex', alignItems: 'flex-end', gap: 4, padding: 10, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.rule, paddingBottom: 'max(10px, env(safe-area-inset-bottom))' },
  input: { minHeight: 44, maxHeight: 140, resize: 'none', fieldSizing: 'content', borderRadius: 22, paddingInline: 16, backgroundColor: c.inset, borderColor: { default: 'transparent', ':hover': c.field, ':focus-visible': c.link } },
  send: { backgroundColor: { default: c.solid, ':hover': c.solidHover }, color: c.onSolid, borderRadius: '50%' },
  sr: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' },
});

export const chatFace = (chat: Chat) => (chat.isGroup ? { name: chat.name, tone: 1 } : chat.people[0]!);
export const chatStatus = (chat: Chat) => {
  if (chat.typing) return `${chat.isGroup ? `${chat.typing.name} está` : 'Está'} a escrever…`;
  if (chat.isGroup) return `${chat.people.map((p) => p.name.split(' ')[0]).join(', ')} e tu`;
  const p = chat.people[0]!;
  return p.online ? 'Online agora' : `Online ${ago(p.lastSeen)}`;
};

const STATUS = { enviada: ['Enviada', Check], entregue: ['Entregue', CheckCheck], lida: ['Lida', CheckCheck] } as const;

/** Conversa completa. É a mesma peça na página de mensagens e na janela ancorada. */
export function Thread({ id, compact, header }: { id: string; compact?: boolean; header: (chat: Chat | undefined) => ReactNode }) {
  const client = useQueryClient(), { data, error } = useQuery(q.chat(id));
  const list = useRef<HTMLDivElement>(null), file = useRef<HTMLInputElement>(null), field = useId();
  const [text, setText] = useState('');
  const send = useSend((m: { text: string; photo?: string }) => sendMessage(id, m), 'chats');
  const like = useMutation({
    mutationFn: (m: Message) => setMessageLike(id, m.id, !m.liked),
    onMutate: (m) => client.setQueryData(q.chat(id).queryKey, (d) => d && { ...d, messages: d.messages.map((x) => (x.id === m.id ? { ...x, liked: !x.liked } : x)) }),
  });
  const messages = data?.messages ?? [], chat = data?.chat, unread = chat?.unread ?? 0;

  useLayoutEffect(() => { const el = list.current; if (el) el.scrollTop = el.scrollHeight; }, [messages.length, !!chat?.typing, id]);
  useEffect(() => {
    if (unread) void markChatRead(id).then(() => client.invalidateQueries({ queryKey: ['chats'] }));
  }, [unread, id, client]);

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (!text.trim() || send.isPending) return;
    const mine = text;
    setText('');
    send.mutate({ text: mine }, { onError: (err) => { setText(mine); toast(err.message); } });
  };
  const photo = async (f?: File) => {
    if (!f) return;
    try { send.mutate({ text: '', photo: await readPhoto(f, 800) }); } catch (e) { toast((e as Error).message); }
  };

  const lastMine = messages.findLast((m) => m.mine);
  if (error) return <Empty icon={ImagePlus} title="Conversa não encontrada">{error.message}</Empty>;
  return (
    <div {...stylex.props(s.root)}>
      <div {...stylex.props(s.head)}>{header(chat)}</div>
      <div ref={list} role="log" aria-label="Mensagens" tabIndex={0} {...stylex.props(s.scroll, compact && s.compact)}>
        <span {...stylex.props(s.push)} />
        {!data && <RowsSkeleton count={3} />}
        {data && !messages.length && <Empty icon={SendHorizontal} title={`Diz olá a ${chat!.name.split(' ')[0]}`}>Esta conversa ainda não começou.</Empty>}
        {messages.map((m, i) => {
          const prev = messages[i - 1], next = messages[i + 1];
          const newDay = !prev || !sameDay(prev.at, m.at), first = newDay || prev.from.id !== m.from.id, last = !next || next.from.id !== m.from.id || !sameDay(next.at, m.at);
          const [label, Tick] = STATUS[m.status];
          return (
            <Fragment key={m.id}>
              {newDay && <span {...stylex.props(s.day)}>{dayLabel(m.at)}</span>}
              <div {...stylex.props(s.line, first && s.first, m.mine && s.mineLine)}>
                {!m.mine && <span {...stylex.props(s.gutter)}>{last && <Avatar who={m.from} size={30} />}</span>}
                <div {...stylex.props(s.stack, m.mine && s.mineStack)}>
                  {first && !m.mine && chat?.isGroup && <span {...stylex.props(s.who)}>{m.from.name.split(' ')[0]}</span>}
                  <div title={clock(m.at)} onDoubleClick={() => like.mutate(m)} {...stylex.props(s.bubble, m.mine ? s.mine : s.theirs)}>
                    {m.photo && <img src={m.photo} alt={`Fotografia enviada por ${m.mine ? 'ti' : m.from.name}`} {...stylex.props(s.photo)} />}
                    {m.text && <p {...stylex.props(s.text)}>{m.text}</p>}
                  </div>
                  {last && <span {...stylex.props(s.foot)}>{clock(m.at)}{m === lastMine && <><Icon as={Tick} size={15} style={m.status === 'lida' && s.read} />{label}</>}</span>}
                </div>
                {!m.mine && <button type="button" aria-label="Gosto desta mensagem" aria-pressed={m.liked} onClick={() => like.mutate(m)} {...stylex.props(s.like, m.liked && s.liked)}><Icon as={Heart} size={16} filled={m.liked} /></button>}
              </div>
            </Fragment>
          );
        })}
        {chat?.typing && (
          <div aria-label={chatStatus(chat)} {...stylex.props(s.line, s.first)}>
            <Avatar who={chat.typing} size={30} /><div {...stylex.props(s.bubble, s.theirs, s.dots)}>{[0, 160, 320].map((d) => <span key={d} {...stylex.props(s.dot, s.delay(d))} />)}</div>
          </div>
        )}
      </div>
      <form onSubmit={submit} {...stylex.props(s.form)}>
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void photo(e.target.files?.[0]); e.target.value = ''; }} />
        <IconButton label="Enviar fotografia" icon={ImagePlus} onClick={() => file.current?.click()} />
        <label htmlFor={field} {...stylex.props(s.sr)}>Escreve uma mensagem</label>
        <textarea id={field} rows={1} value={text} maxLength={2000} placeholder="Escreve uma mensagem" onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }} {...stylex.props(inputStyle, s.input)} />
        {text.trim() && <IconButton label="Enviar" icon={SendHorizontal} type="submit" style={s.send} />}
      </form>
    </div>
  );
}
