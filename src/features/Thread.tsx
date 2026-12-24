import * as stylex from '@stylexjs/stylex';
import { ArrowDown, BarChart3, CalendarClock, CalendarPlus, Camera, EyeOff, FileText, Image as Pic, ImagePlay, Lock, MapPin, Mic, Pin, Plus, SendHorizontal, Smile, Sparkles, Sticker, Trash2, X } from 'lucide-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { Chat, Message } from '../../core/types';
import { rpc } from '../api/backend';
import { fire, q as query, useDo, useGet, useMe } from '../api/queries';
import { typing } from '../layout/live';
import { sealFor, sendSecretFile, useSecret, useUnsealed, type Secret, type SecretBody } from '../lib/e2e';
import { t } from '../lib/i18n';
import { camera, canListen, canRecord, listen, pick, record, send, use, where } from '../lib/media';
import { discard, outbox, retry, sendLater, type Outgoing, type Waiting } from '../lib/outbox';
import { dayLabel, firstName, sameDay, span, toLocal } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Avatar, Button, Empty, Icon, IconButton } from '../ui/controls';
import { Line, Menu, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';
import { toast } from '../ui/toast';
import { Write, type WriteRef } from '../ui/Write';
import { Bubble, SecretBodyView, type Acts } from './Bubble';
import { gistOf, isOpen, unlocked } from './chat-lib';
import { themed } from './chat-themes';
import { canCall } from './ChatInfo';
import { EmojiPick } from './Composer';
import { openForward, openSafety, PollMaker, StickerPick, Unlock } from './chat-tools';
import { GameIcon, openGames } from './Game';
import { pickGif } from './GifPick';
import { openPlanCall } from './PlannedCalls';
import { openRecorder } from './Recorder';

const blink = stylex.keyframes({ '0%, 60%, 100%': { opacity: 0.25 }, '30%': { opacity: 1 } });
const s = stylex.create({
  box: { position: 'relative', display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }, scroll: { flexGrow: 1, minHeight: 0, overflowX: 'hidden', overflowY: 'auto', overscrollBehavior: 'contain', display: 'flex', flexDirection: 'column', paddingInline: { default: 20, [bp.phone]: 12 }, paddingBlock: 16 }, compact: { paddingInline: 12, paddingBlock: 12 }, push: { flexGrow: 1 }, day: { alignSelf: 'center', marginBlock: 14, paddingBlock: 3, paddingInline: 12, borderRadius: 20, backgroundColor: c.inset, color: c.muted, fontSize: 12, fontWeight: 600 }, fresh: { alignSelf: 'stretch', textAlign: 'center', marginBlock: 12, color: c.link, fontSize: 12, fontWeight: 700, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: c.link, lineHeight: 1.8 },
  banner: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10, paddingBlock: 8, paddingInline: 16, fontSize: 14, textAlign: 'left', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: c.rule, backgroundColor: c.paper }, grow: { flexGrow: 1, flexBasis: 160 }, cut: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flexGrow: 1 }, warn: { color: c.danger, fontWeight: 600 },
  writing: { display: 'flex', alignItems: 'flex-end', gap: 8, marginTop: 10 }, dots: { display: 'flex', gap: 4, borderRadius: 18, borderBottomLeftRadius: 5, backgroundColor: c.hover, paddingBlock: 14, paddingInline: 16 }, dot: { width: 7, height: 7, borderRadius: '50%', backgroundColor: c.muted, animationName: blink, animationDuration: '1.2s', animationIterationCount: 'infinite' }, delay: (ms: number) => ({ animationDelay: `${ms}ms` }),
  form: { flexShrink: 0, display: 'flex', alignItems: 'flex-end', gap: 4, padding: 10, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.rule, paddingBottom: 'max(10px, env(safe-area-inset-bottom))' }, input: { minHeight: 44, maxHeight: 140, borderRadius: 22, paddingInline: 16, backgroundColor: c.inset, borderColor: { default: 'transparent', ':hover': c.field, ':focus-visible': c.link } }, send: { backgroundColor: { default: c.solid, ':hover': c.solidHover }, color: c.onSolid, borderRadius: '50%' },
  above: { flexShrink: 0, display: 'flex', alignItems: 'center', gap: 10, paddingBlock: 8, paddingInline: 16, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.rule, fontSize: 14 }, quote: { flexGrow: 1, borderLeftWidth: 3, borderLeftStyle: 'solid', borderLeftColor: c.link, paddingLeft: 10, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, ideas: { flexWrap: 'wrap' }, closed: { padding: 16, textAlign: 'center', color: c.muted, fontSize: 14, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.rule },
  wait: { alignSelf: 'flex-end', display: 'grid', justifyItems: 'end', maxWidth: 'min(78%, 520px)', marginTop: 6 }, waitBubble: { borderRadius: 18, borderBottomRightRadius: 5, backgroundColor: `var(--minha, ${c.solid})`, color: c.onSolid, opacity: 0.65, fontSize: 15 }, waitText: { paddingBlock: 8, paddingInline: 12, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }, waitFoot: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: c.muted }, link: { color: c.link, fontWeight: 650 }, down: { position: 'absolute', zIndex: 2, right: 18, bottom: 12, backgroundColor: c.paper, boxShadow: c.float, borderRadius: '50%' }, area: { position: 'relative', flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }, live: { display: 'flex', alignItems: 'center', gap: 10, flexGrow: 1, minHeight: 44, paddingInline: 12, fontVariantNumeric: 'tabular-nums', fontWeight: 650 }, rec: { width: 10, height: 10, borderRadius: '50%', backgroundColor: c.danger, flexShrink: 0 },
});
const drafts = new Map<string, string>();

function Pending({ w, chat, secret }: { w: Waiting; chat: Chat; secret?: Secret | undefined }) {
  const un = useUnsealed(w.input.cipher ? secret : undefined, chat.id, w.input.cipher ?? '');
  return <div {...stylex.props(s.wait)}><div {...stylex.props(s.waitBubble)}>{w.input.cipher ? <SecretBodyView body={un.body} /> : <p {...stylex.props(s.waitText)}>{w.input.text || (w.input.gif ? `GIF: ${w.input.gif.lines.join(' ')}` : w.input.media ? t('Ficheiro') : w.input.place ? t('Localização') : t('Mensagem'))}</p>}</div><span {...stylex.props(s.waitFoot)}>{w.error ? <><span role="alert" {...stylex.props(s.warn)}>{t(w.error)}</span><button type="button" onClick={() => retry(w.key)} {...stylex.props(s.link)}>{t('Tentar de novo')}</button></> : navigator.onLine ? t('A enviar…') : t('Segue quando houver rede')}{(w.error || !navigator.onLine) && <button type="button" onClick={() => discard(w.key)} {...stylex.props(s.link)}>{t('Apagar')}</button>}</span></div>;
}

/** Conversa completa. É a mesma peça na página de mensagens, na janela ancorada e nos canais das comunidades. */
export function Thread({ id, compact, header, at }: { id: string; compact?: boolean; header: (chat: Chat | undefined) => ReactNode; at?: string | null }) {
  const { data: chat, error } = useGet('getChat', { id }), open = unlocked.use(), [, tick] = useState(0);
  useEffect(() => { if (!chat?.locked || !isOpen(open)) return; const k = setTimeout(() => tick((n) => n + 1), open - Date.now() + 50); return () => clearTimeout(k); }, [chat?.locked, open]);
  return <div {...stylex.props(s.box)}>{header(chat)}{error ? <Empty icon={Lock} title={t('Não foi possível abrir')}>{error.message}</Empty> : !chat ? <RowsSkeleton /> : chat.locked && !isOpen(open) ? <Unlock /> : <Talk key={id} chat={chat} compact={compact} at={at} />}</div>;
}

function Talk({ chat, compact, at }: { chat: Chat; compact?: boolean | undefined; at?: string | null | undefined }) {
  const id = chat.id, me = useMe(), [take, setTake] = useState(60), { data, isPlaceholderData } = useQuery({ ...query('getMessages', { chat: id, take }), placeholderData: keepPreviousData }), list = data?.items ?? [], secret = useSecret(chat), writing = typing.use()[id], waiting = outbox.use().filter((w) => w.input.chat === id && w.user === me.id);
  const box = useRef<HTMLDivElement>(null), stick = useRef(true), before = useRef(0), from = useRef<number>(undefined), [below, setBelow] = useState(false), [found, setFound] = useState<string>(), target = useRef(at ?? undefined), [reply, setReply] = useState<{ m: Message; text: string }>(), [edit, setEdit] = useState<{ m: Message; text: string }>(), [firstNew, setFirstNew] = useState<string>();
  useEffect(() => { target.current = at ?? undefined; if (at) tryJump(at); }, [at]);
  useEffect(() => { if (from.current !== undefined || !data) return; from.current = chat.unread; if (chat.unread) setFirstNew(list.filter((m) => !m.mine && m.kind !== 'sistema').at(-chat.unread)?.id); }, [data]);
  useEffect(() => { if (chat.unread && !chat.request && document.visibilityState === 'visible') fire('markRead', { id }); }, [chat.unread, chat.request, id, list.length]);
  useEffect(() => { const on = () => { if (document.visibilityState === 'visible' && chat.unread && !chat.request) fire('markRead', { id }); }; document.addEventListener('visibilitychange', on); return () => document.removeEventListener('visibilitychange', on); }, [chat.unread, chat.request, id]);
  // Ao carregar mensagens antigas, o que se estava a ler fica no mesmo sítio.
  // O que eu acabei de enviar fica sempre à vista, mesmo que estivesse a ler mais acima.
  const tail = useRef<string>(undefined); useLayoutEffect(() => { const l = list.at(-1); if (!l) return; if (tail.current && tail.current !== l.id && l.mine && l.kind !== 'sistema' && !before.current) stick.current = true; tail.current = l.id; }, [list.at(-1)?.id]);
  useLayoutEffect(() => { const el = box.current; if (!el) return; if (before.current) { el.scrollTop = el.scrollHeight - before.current; if (!isPlaceholderData) before.current = 0; } else if (stick.current && !target.current) el.scrollTop = el.scrollHeight; if (target.current && list.length) tryJump(target.current); }, [list.length, list.at(-1)?.id, waiting.length, !!writing, isPlaceholderData]);
  useEffect(() => { const el = box.current; if (!el || typeof ResizeObserver === 'undefined') return; const o = new ResizeObserver(() => { if (stick.current && !target.current) el.scrollTop = el.scrollHeight; }); for (const k of [...el.querySelectorAll('[data-id]')].slice(-12)) o.observe(k); return () => o.disconnect(); }, [list.length]);
  function tryJump(key: string) { const el = box.current?.querySelector(`[data-id="${CSS.escape(key)}"]`); if (el) { target.current = undefined; stick.current = false; el.scrollIntoView({ block: 'center' }); setFound(key); setTimeout(() => setFound(undefined), 1800); } else if (data?.next && !isPlaceholderData && take < 1500) { target.current = key; setTake((n) => Math.min(1500, n * 3)); } else if (data && !data.next) target.current = undefined; }
  const latest = useRef(tryJump); latest.current = tryJump;
  const acts = useMemo<Acts>(() => ({ reply: (m, text) => { setEdit(undefined); setReply({ m, text: text || gistOf(m) }); }, edit: (m, text) => { setReply(undefined); setEdit({ m, text }); }, forward: (m) => openForward(m), jump: (k) => latest.current(k) }), []);
  const scroll = () => { const el = box.current!; const far = el.scrollHeight - el.scrollTop - el.clientHeight; stick.current = far < 80; setBelow(far > 400); if (el.scrollTop < 120 && data?.next && !isPlaceholderData && take < 1500) { before.current = el.scrollHeight - el.scrollTop; setTake((n) => Math.min(1500, n + 100)); } };
  const theme = themed(chat.theme), writer = chat.people.find((p) => p.id === writing?.who) ?? chat.typing, seen = list.findLast((m) => m.mine && !m.deleted && m.kind !== 'sistema' && (chat.isGroup ? m.readBy.length > 0 : m.status === 'lida'))?.id;
  const submit = (o: Partial<Outgoing> & { body?: SecretBody }) => { void (async () => { const { body, ...rest } = o; try { const input: Outgoing = { chat: id, text: '', ...(reply && { reply: reply.m.id }), ...rest }; if (secret) { input.cipher = await sealFor(secret, id, body ?? { text: input.text }); input.text = ''; delete input.kind; } stick.current = true; sendLater(me.id, input); setReply(undefined); } catch (e) { toast((e as Error).message); } })(); };
  return (
    <>
      {chat.request && <Request chat={chat} />}
      {chat.pins[0] && <Pins chat={chat} jump={acts.jump} />}
      {secret && <SecretBar secret={secret} chat={chat} />}
      <div {...stylex.props(s.area, theme?.style)} style={theme?.vars}>
        <div ref={box} role="log" aria-label={t('Mensagens com {name}', { name: chat.name })} tabIndex={0} onScroll={scroll} {...stylex.props(s.scroll, compact && s.compact)}>
          <span {...stylex.props(s.push)} />{!data && <RowsSkeleton />}{data && !list.length && !waiting.length && <Text kind="muted" style={s.day}>{secret ? t('Só vocês os dois conseguem ler o que aqui escreverem.') : t('Diz olá.')}</Text>}
          {list.map((m, i) => { const p = list[i - 1], n = list[i + 1], day = !p || !sameDay(p.at, m.at), near = (a?: Message, b?: Message) => !!a && !!b && a.from.id === b.from.id && b.at - a.at < 5 * 6e4 && a.kind !== 'sistema' && b.kind !== 'sistema' && sameDay(a.at, b.at); return <div key={m.id} style={{ display: 'contents' }}>{day && <span {...stylex.props(s.day)}>{dayLabel(m.at)}</span>}{m.id === firstNew && <span {...stylex.props(s.fresh)}>{t('Novas')}</span>}<Bubble m={m} chat={chat} first={!near(p, m)} last={!near(m, n)} found={found === m.id} secret={secret} acts={acts} compact={compact} seen={m.id === seen} /></div>; })}
          {waiting.map((w) => <Pending key={w.key} w={w} chat={chat} secret={secret} />)}
          {(writing || chat.typing) && <div role="status" aria-label={writer ? t('{name} está a escrever…', { name: firstName(writer.name) }) : t('Está a escrever…')} {...stylex.props(s.writing)}>{writer && <Avatar who={writer} size={28} />}<div {...stylex.props(s.dots)}>{[0, 160, 320].map((d) => <span key={d} {...stylex.props(s.dot, s.delay(d))} />)}</div></div>}
        </div>
        {below && <IconButton label={t('Ir para o fim')} icon={ArrowDown} style={s.down} onClick={() => { stick.current = true; box.current!.scrollTop = box.current!.scrollHeight; }} />}
      </div>
      {chat.canWrite ? !chat.request && <Writer key={edit?.m.id ?? 'novo'} chat={chat} secret={secret} compact={compact} submit={submit} reply={reply} edit={edit} clear={() => { setReply(undefined); setEdit(undefined); }} /> : <p {...stylex.props(s.closed)}>{chat.kind === 'difusao' ? t('Só quem administra escreve aqui.') : chat.closed ? t('Esta conversa foi fechada.') : t('Não podes responder a esta conversa.')}</p>}
    </>
  );
}
function Request({ chat }: { chat: Chat }) { const go = useDo('answerRequest'); return <div {...stylex.props(s.banner)}><Text style={s.grow}>{t('{name} quer falar contigo. Só saberá que leste se aceitares.', { name: chat.name })}</Text><Button small variant="primary" disabled={go.isPending} onClick={() => go.mutate({ id: chat.id, on: true })}>{t('Aceitar')}</Button><Button small onClick={() => go.mutate({ id: chat.id, on: false })}>{t('Recusar')}</Button><Button small variant="text" onClick={() => go.mutate({ id: chat.id, on: false, block: true })}>{t('Bloquear')}</Button></div>; }
function Pins({ chat, jump }: { chat: Chat; jump: (id: string) => void }) { const [i, setI] = useState(0), p = chat.pins[i % chat.pins.length]!; return <button type="button" aria-label={t('Mensagem fixada: {text}', { text: p.text })} onClick={() => { jump(p.id); setI(i + 1); }} {...stylex.props(s.banner)} style={{ flexWrap: 'nowrap' }}><Icon as={Pin} size={16} /><span {...stylex.props(s.cut)}>{t(p.text)}</span>{chat.pins.length > 1 && <Text kind="small" as="span">{(i % chat.pins.length) + 1}/{chat.pins.length}</Text>}</button>; }
function SecretBar({ secret, chat }: { secret: Secret; chat: Chat }) {
  if (secret.elsewhere) return <div {...stylex.props(s.banner)}><Icon as={Lock} size={17} /><Text style={s.grow}>{t('Esta conversa está ligada a outro aparelho teu. Se a trouxeres para aqui, as mensagens antigas ficam só no outro.')}</Text><Button small onClick={secret.useHere}>{t('Usar aqui')}</Button></div>;
  return <div {...stylex.props(s.banner)}><Icon as={Lock} size={17} /><Text kind="muted" style={[s.grow, secret.changed && s.warn]}>{!secret.peer ? t('À espera que {name} abra a conversa. Até lá não dá para enviar.', { name: chat.name }) : secret.changed ? t('A chave de {name} mudou desde que a confirmaste. Confirmem outra vez.', { name: chat.name }) : secret.checked ? t('Cifrada de ponta a ponta e confirmada') : t('Cifrada de ponta a ponta')}</Text>{secret.code && <Button small variant="text" onClick={() => openSafety(secret, chat)}>{t('Código de segurança')}</Button>}</div>;
}

interface WriterProps { chat: Chat; secret?: Secret | undefined; compact?: boolean | undefined; submit: (o: Partial<Outgoing> & { body?: SecretBody }) => void; reply?: { m: Message; text: string } | undefined; edit?: { m: Message; text: string } | undefined; clear: () => void }
function Writer({ chat, secret, compact, submit, reply, edit, clear }: WriterProps) {
  const id = chat.id, [text, setText] = useState(edit?.text ?? drafts.get(id) ?? ''), field = useRef<WriteRef>(null), told = useRef(0), [busy, setBusy] = useState(false), [ideas, setIdeas] = useState<string[]>(), save = useDo('editMessage', { done: clear });
  const write = (v: string) => { setText(v); if (!edit) drafts.set(id, v); if (v && Date.now() - told.current > 3000) { told.current = Date.now(); void rpc('typing', { id }).catch(() => {}); } };
  useEffect(() => { if (reply || edit) field.current?.focus(); }, [reply, edit]);
  useEffect(() => setIdeas(undefined), [chat.last?.id]);
  const done = () => { setText(''); drafts.delete(id); setIdeas(undefined); };
  const go = (e?: FormEvent) => { e?.preventDefault(); const v = text.trim(); if (!v) return; if (edit) { void (async () => { try { save.mutate({ id: edit.m.id, text: secret ? '.' : v, ...(secret && { cipher: await sealFor(secret, id, { text: v }) }) }); } catch (x) { toast((x as Error).message); } })(); return; } submit({ text: v }); done(); field.current?.focus(); };
  const files = async (list: File[], o: { once?: boolean; asFile?: boolean } = {}) => {
    if (!list.length) return; setBusy(true);
    try { if (secret) for (const f of list.slice(0, 10)) submit({ body: { file: await sendSecretFile(f), ...(text.trim() && { text: text.trim() }) } }); else { const media = []; for (const f of list.slice(0, 10)) media.push(use(await send(f, o.asFile ? { asFile: true } : {}))); submit({ text: text.trim(), media, ...(o.once && { once: true }) }); } done(); } catch (x) { toast((x as Error).message); } setBusy(false);
  };
  const place = async (live?: number) => { try { submit({ place: { ...await where(), ...(live && { live }) } }); } catch (x) { toast((x as Error).message); } };
  const schedule = async () => { if (!text.trim()) return toast(t('Escreve primeiro a mensagem.')); const v = await ask({ title: t('Agendar mensagem'), field: { label: t('Quando'), type: 'datetime-local', value: toLocal(Date.now() + 36e5) }, yes: t('Agendar') }), when = v ? new Date(v).getTime() : 0; if (!when) return; if (when <= Date.now()) return toast(t('Escolhe uma hora que ainda não passou.')); submit({ text: text.trim(), at: when }); done(); };
  const suggest = async () => { setBusy(true); try { setIdeas((await rpc('assist', { do: 'responder', chat: id })).options); } catch (x) { toast((x as Error).message); } setBusy(false); };
  return (
    <div onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); }} onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); void files([...e.dataTransfer.files]); } }}>
      {!!ideas?.length && <div {...stylex.props(s.above, s.ideas)}>{ideas.map((x) => <Button key={x} small onClick={() => { write(x); setIdeas(undefined); field.current?.focus(); }}>{x}</Button>)}<IconButton label={t('Fechar sugestões')} icon={X} size={17} onClick={() => setIdeas(undefined)} /></div>}
      {(reply || edit) && <div {...stylex.props(s.above)}><span {...stylex.props(s.quote)}><strong>{edit ? t('A editar') : t('Resposta a {name}', { name: reply!.m.mine ? t('ti') : reply!.m.from.name })}</strong> {edit?.text ?? reply?.text}</span><IconButton label={t('Cancelar')} icon={X} size={18} onClick={clear} /></div>}
      <form onSubmit={go} {...stylex.props(s.form)}>
        {!edit && <Menu label={t('Juntar à mensagem')} icon={Plus} items={() => [
          { label: t('Fotografias e vídeos'), icon: Pic, run: () => void pick('image/*,video/*', true).then((l) => files(l)) }, canRecord() && { label: t('Gravar vídeo'), icon: Camera, run: () => openRecorder('video', (f) => void files([f])) }, { label: t('Ficheiro'), icon: FileText, run: () => void pick('', true).then((l) => files(l, { asFile: true })) },
          !secret && { label: t('GIF'), note: t('Frases que se mexem'), icon: ImagePlay, run: () => pickGif((gif) => submit({ gif, kind: 'gif' })) }, !secret && { label: t('Jogar'), icon: GameIcon, run: () => openGames(id) }, !secret && canCall(chat) && { label: t('Marcar uma chamada'), icon: CalendarPlus, run: () => openPlanCall(id) },
          ...(secret ? [] : [{ label: t('Ver uma vez'), note: t('Desaparece depois de aberta'), icon: EyeOff, run: () => void pick('image/*,video/*').then((l) => files(l, { once: true })) }, { label: t('Onde estou'), icon: MapPin, run: () => void place() }, { label: t('Seguir-me durante uma hora'), note: t('Atualiza enquanto o site estiver aberto'), icon: MapPin, run: () => void place(60) }, { label: t('Sondagem'), icon: BarChart3, run: () => show((close) => <PollMaker onClose={close} onDone={(q, poll) => submit({ text: q, poll, kind: 'sondagem' })} />) }, { label: t('Autocolante'), icon: Sticker, run: () => show((close) => <StickerPick onClose={close} onPick={(x) => submit({ text: x, kind: 'autocolante' })} />) }, { label: t('Agendar envio'), icon: CalendarClock, run: () => void schedule() }, { label: t('Sugerir respostas'), icon: Sparkles, run: () => void suggest() }]),
          compact && { label: t('Emojis'), icon: Smile, run: () => show((close) => <EmojiPick onClose={close} onPick={(x) => field.current?.insert(x)} />) },
        ]} />}
        <Write ref={field} up all={chat.canAll} label={edit ? t('Editar mensagem') : t('Escreve uma mensagem')} value={text} placeholder={t('Mensagem')} maxLength={8000} onChange={write} onSend={() => go()} style={s.input} onPaste={(e) => { const f = [...e.clipboardData.files]; if (f.length) { e.preventDefault(); void files(f); } }} />
        {!compact && <IconButton label={t('Emojis')} icon={Smile} onClick={() => show((close) => <EmojiPick onClose={close} onPick={(x) => field.current?.insert(x)} />)} />}
        {text.trim() || edit || !canRecord() ? <IconButton type="submit" label={edit ? t('Guardar') : t('Enviar')} icon={SendHorizontal} disabled={!text.trim() || busy} style={s.send} /> : <Voice busy={busy} onDone={async (f, dur, words) => { setBusy(true); try { if (secret) submit({ body: { file: await sendSecretFile(f, dur) } }); else { const m = use(await send(f)); submit({ kind: 'voz', text: words, media: [m] }); } } catch (x) { toast((x as Error).message); } setBusy(false); }} />}
      </form>
    </div>
  );
}
/** Um toque começa a gravar, outro envia. O navegador escreve a transcrição enquanto se fala, onde sabe ouvir. */
function Voice({ busy, onDone }: { busy: boolean; onDone: (f: File, dur: number, words: string) => void }) {
  const run = useRef<{ stop: () => Promise<File>; quiet?: () => void; stream: MediaStream; at: number; words: string[] }>(undefined), [secs, setSecs] = useState<number>();
  const end = async (keep: boolean) => { const r = run.current; if (!r) return; run.current = undefined; setSecs(undefined); r.quiet?.(); const f = await r.stop(), dur = (Date.now() - r.at) / 1000; r.stream.getTracks().forEach((k) => k.stop()); if (!keep) return; if (dur < 0.7) toast(t('Foi demasiado curta. Fala e volta a tocar para enviar.')); else onDone(f, dur, r.words.join(' ')); };
  useEffect(() => () => { void end(false); }, []);
  useEffect(() => { if (secs === undefined) return; const k = setTimeout(() => { const n = (Date.now() - (run.current?.at ?? 0)) / 1000; if (n > 600) void end(true); else setSecs(n); }, 250); return () => clearTimeout(k); }, [secs]);
  const start = async () => { try { const stream = await camera({ audio: { echoCancellation: true, noiseSuppression: true } }), words: string[] = [], quiet = canListen() ? listen((x, final) => { if (final && x) words.push(x); }) : undefined; run.current = { ...record(stream, 'audio'), stream, at: Date.now(), words, ...(quiet && { quiet }) }; setSecs(0); } catch (e) { toast((e as Error).message); } };
  if (secs === undefined) return <IconButton label={t('Gravar mensagem de voz')} icon={Mic} disabled={busy} onClick={() => void start()} />;
  return <Line gap={4}><span role="status" {...stylex.props(s.live)}><span {...stylex.props(s.rec)} />{span(secs)}</span><IconButton label={t('Deitar fora a gravação')} icon={Trash2} onClick={() => void end(false)} /><IconButton label={t('Enviar mensagem de voz')} icon={SendHorizontal} style={s.send} onClick={() => void end(true)} /></Line>;
}
