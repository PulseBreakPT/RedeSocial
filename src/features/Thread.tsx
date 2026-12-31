import {markDraftActivity} from '../lib/accountDraftGuard';
import { INK } from './ink';
import * as stylex from '@stylexjs/stylex';
import { ScanText, BarChart3, CalendarClock, CalendarPlus, Camera, Clock, Copy, EyeOff, FileText, Forward, Image as Pic, ImagePlay, Lock, MapPin, Pencil, Pin, Plus, CornerUpLeft, SendHorizontal, Smile, Star, Sticker, Trash2, X } from 'lucide-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Fragment, lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent as Tecla, type ReactNode } from 'react';
import type { Chat, Message } from '../../core/types';
import { rpc } from '../api/backend';
import { fire, q as query, useDo, useGet, useMe, queryClient } from '../api/queries';
import { typing } from '../layout/live';
import { sealFor, sendSecretFile, useSecret, useUnsealed, type Secret, type SecretBody } from '../lib/e2e';
import { locale, t } from '../lib/i18n';
import { spoken } from '../lib/spoken';
import { followPlace, stopPlace } from '../lib/live-place';
import { ask } from '../ui/ask';
import { canRecord, pick, send, use, where } from '../lib/media';
import { discard, outbox, retry, sendLater, type Outgoing, type Waiting } from '../lib/outbox';
import { copy, count, dayLabel, firstName, plural, sameDay } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { Avatar, Button, Empty, GoButton, Icon, IconButton } from '../ui/controls';
import { Menu, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';
import { toast } from '../ui/toast';
import { Write, type WriteRef } from '../ui/Write';
import { chatFace } from './chat-lib';
import { Bubble, SecretBodyView, type Acts } from './Bubble';
import { openBeforeSend, openScheduled, openVanish, openWhen, vanishName, whenLabel } from './chat-extras';
import { draftKey, drafts, gistOf, isOpen, saveDraft, unlocked } from './chat-lib';
import { sessionDraftEpoch } from '../lib/sessionDrafts';
import { themed } from './chat-themes';
import { canCall } from './ChatInfo';
import { EmojiPick } from './Composer';
import { openForward, openSafety, PollMaker, StickerPick, Unlock } from './chat-tools';
import { GameIcon, openGames } from './Game';
import { pickGif } from './GifPick';
import { openPlanCall } from './PlannedCalls';
import { openRecorder } from './Recorder';
import { VoiceNote } from './VoiceNote';
import { morning, smallHours, whenIn } from '../../core/sinais';
import { sureToSay, sharesKey, sureToTell } from './cuidado';
import { openEventForm } from './event-form';
import { MsgState } from './MsgState';
import { motor } from '../lib/motor';
import { still } from '../ui/motion';
import { AoFundo, Acima } from './conversa/fundo';
import { EnvioBolha, Falhou, useEnvios } from './conversa/envios';
import { podeProcurar, procurar } from './conversa/estado';
import { Gallery, Photo } from '../ui/media';
import './plus.css';

/** Só chega quando se procura. */
const Procura = lazy(() => import('./conversa/procura'));

const blink = stylex.keyframes({ '0%, 60%, 100%': { opacity: 0.25 }, '30%': { opacity: 1 } });
const s = stylex.create({
  box: { position: 'relative', display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }, scroll: { flexGrow: 1, minHeight: 0, overflowX: 'hidden', overflowY: 'auto', overscrollBehavior: 'contain', display: 'flex', flexDirection: 'column', paddingInline: { default: 20, [bp.phone]: 12 }, paddingBlock: 16 }, compact: { paddingInline: 12, paddingBlock: 12 }, push: { flexGrow: 1 },
  banner: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 12, paddingBlock: 8, paddingInline: 16, fontSize: 14, textAlign: 'left', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: c.rule, backgroundColor: c.paper }, grow: { flexGrow: 1, flexBasis: 160 }, lock: { marginRight: 4 }, cut: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flexGrow: 1 }, warn: { color: c.danger, fontWeight: 600 },
  writing: { display: 'flex', alignItems: 'flex-end', gap: 8, marginTop: 10 }, dots: { display: 'flex', gap: 4, paddingBlock: 15, paddingInline: 16 }, dot: { width: 7, height: 7, borderRadius: '50%', backgroundColor: c.muted, animationName: blink, animationDuration: '1.2s', animationIterationCount: 'infinite' }, delay: (ms: number) => ({ animationDelay: `${ms}ms` }),
  form: { flexShrink: 0, display: 'flex', alignItems: 'flex-end', gap: 2 }, input: { minHeight: 44, maxHeight: 140 }, send: { backgroundColor: { default: c.act, ':hover': c.actHover }, color: c.onAct, borderRadius: '50%' },
  above: { flexShrink: 0, display: 'flex', alignItems: 'center', gap: 12, paddingBlock: 8, paddingInline: 16, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.rule, fontSize: 14 }, quote: { flexGrow: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, ideas: { flexWrap: 'wrap' }, closed: { padding: 16, textAlign: 'center', color: c.muted, fontSize: 14, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.rule },
  wait: { alignSelf: 'flex-end', display: 'grid', justifyItems: 'end', maxWidth: 'min(78%, 520px)', marginTop: 6 }, waitBubble: { overflow: 'hidden', borderRadius: 16, backgroundColor: 'var(--minha, light-dark(#14171f, #383d49))', color: c.onSolid, opacity: 0.65, fontSize: 16 }, waitText: { paddingBlock: 8, paddingInline: 13, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }, waitFoot: { display: 'flex', alignItems: 'center', gap: 8, minHeight: 24, fontSize: 12, color: c.muted }, waitMedia: { width: { default: 300, [bp.phone]: 250 }, maxWidth: '100%', marginTop: -14 }, link: { minHeight: 44, paddingInline: 8, color: c.link, fontWeight: 600 }, area: { position: 'relative', flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }, note: { alignSelf: 'center', display: 'flex', alignItems: 'center', gap: 8, color: c.muted, fontSize: 12, fontWeight: 600, textAlign: 'center' }, sel: { flexShrink: 0, display: 'flex', alignItems: 'center', gap: { default: 8, [bp.phone]: 0 }, minHeight: 64, paddingInline: 10, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.rule, paddingBottom: 'env(safe-area-inset-bottom)' }, hidden: { position: 'absolute', zIndex: 3, inset: 0, display: 'grid', placeContent: 'center', justifyItems: 'center', gap: 12, backgroundColor: c.paper, color: c.muted, fontWeight: 600 },
  meet: { flexShrink: 0, display: 'grid', gap: 12, padding: 16, paddingBottom: 'max(16px, env(safe-area-inset-bottom))', borderRadius: '24px 24px 0 0', backgroundColor: c.paper, color: c.ink, boxShadow: '0 -8px 24px -12px #14171f33' }, pair: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }, who: { display: 'flex', alignItems: 'center', gap: 12, lineHeight: 1.35 }, row: { display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
});

function Pending({ w, chat, secret }: { w: Waiting; chat: Chat; secret?: Secret | undefined }) {
  const un = useUnsealed(w.input.cipher ? secret : undefined, chat.id, w.input.cipher ?? ''), looks = w.input.once ? [] : w.input.media?.filter((m) => m.kind === 'foto' || m.kind === 'video') ?? [], says = w.input.text || (looks.length ? '' : w.input.gif ? `GIF: ${w.input.gif.lines.join(' ')}` : w.input.kind === 'voz' ? t('Mensagem de voz') : w.input.media ? t('Ficheiro') : w.input.place ? t('Localização') : t('Mensagem'));
  return <div {...stylex.props(s.wait)}><div data-minha {...stylex.props(s.waitBubble)}>{w.input.cipher ? <SecretBodyView body={un.body} /> : <>{looks.length > 0 && <div {...stylex.props(s.waitMedia)}><Gallery media={looks} /></div>}{says && <p {...stylex.props(s.waitText)}>{says}</p>}</>}</div>{w.error ? <Falhou porque={t(w.error)} tentar={() => retry(w.key)} apagar={() => discard(w.key)} /> : <span {...stylex.props(s.waitFoot)}><MsgState is="espera" />{navigator.onLine ? t('A enviar…') : t('Segue quando houver rede')}{!navigator.onLine && <button type="button" onClick={() => discard(w.key)} {...stylex.props(s.link)}>{t('Apagar')}</button>}</span>}</div>;
}

/** Conversa completa. É a mesma peça na página de mensagens, na janela ancorada e nos canais das comunidades. */
export function Thread({ id, compact, header, at }: { id: string; compact?: boolean; header: (chat: Chat | undefined) => ReactNode; at?: string | null }) {
  const { data: chat, error } = useGet('getChat', { id }), open = unlocked.use(), [, tick] = useState(0);
  useEffect(() => { if (!chat?.locked || !isOpen(open)) return; const k = setTimeout(() => tick((n) => n + 1), open - Date.now() + 50); return () => clearTimeout(k); }, [chat?.locked, open]);
  return <div data-conversa {...stylex.props(s.box)}>{header(chat)}{error ? <Empty icon={Lock} title={t('Não deu para abrir')} action={!compact && <GoButton to="/mensagens">{t('Ver as tuas conversas')}</GoButton>}>{error.message}</Empty> : !chat ? <RowsSkeleton /> : chat.locked && !isOpen(open) ? <Unlock /> : <Talk key={id} chat={chat} compact={compact} at={at} />}</div>;
}

/** Seguidas, da mesma pessoa e com menos de cinco minutos: leem-se como uma só fala. */
const near = (a?: Message, b?: Message) => !!a && !!b && a.from.id === b.from.id && b.at - a.at < 5 * 6e4 && a.kind !== 'sistema' && b.kind !== 'sistema' && !a.call && !b.call && sameDay(a.at, b.at);

function Talk({ chat, compact, at }: { chat: Chat; compact?: boolean | undefined; at?: string | null | undefined }) {
  const id = chat.id, me = useMe(), [take, setTake] = useState(60), { data, isPlaceholderData, isFetching, error, refetch } = useQuery({ ...query('getMessages', { chat: id, take }), placeholderData: keepPreviousData }), all = data?.items ?? [], later = all.filter((m) => m.status === 'agendada'), list = later.length ? all.filter((m) => m.status !== 'agendada') : all, [sel, setSel] = useState<string[]>(), secret = useSecret(chat), writing = typing.use()[id], waiting = outbox.use().filter((w) => w.input.chat === id && w.user === me.id);
  const liveCaptures=useRef(new Set<string>()), locationGeneration=useRef(0);
  useEffect(()=>{const generation=++locationGeneration.current;return()=>{if(locationGeneration.current===generation)locationGeneration.current++;for(const loc of liveCaptures.current){stopPlace(loc);void rpc('movePlace',{id:loc,stop:true}).catch(()=>{});}liveCaptures.current.clear();}},[id,me.id]);
  const box = useRef<HTMLDivElement>(null), stick = useRef(true), before = useRef(0), from = useRef<number>(undefined), [below, setBelow] = useState(false), [found, setFound] = useState<string>(), target = useRef(at ?? undefined), routeTarget = useRef(at), highlightTimer = useRef<ReturnType<typeof setTimeout>>(undefined), [reply, setReply] = useState<{ m: Message; text: string }>(), [edit, setEdit] = useState<{ m: Message; text: string }>(), [firstNew, setFirstNew] = useState<string>(), [above, setAbove] = useState(0), arrived = useRef(chat.unread), sending = useEnvios(), seeking = procurar.use() === id && podeProcurar(chat) && !compact;
  useEffect(() => { if (routeTarget.current === at) return; routeTarget.current = at; target.current = at ?? undefined; if (at) tryJump(at); }, [at]);
  useEffect(() => () => clearTimeout(highlightTimer.current), []);
  // Quantas havia por ler conta-se ao entrar: o aviso de leitura podia chegar antes das mensagens e apagar o sítio onde começam.
  const fresh = (n: number) => list.filter((m) => !m.mine && m.kind !== 'sistema').at(-n)?.id ?? list.find((m) => !m.mine)?.id;
  useEffect(() => { if (from.current !== undefined || !data) return; from.current = chat.unread || arrived.current; if (from.current) { setFirstNew(fresh(from.current)); /* Uma só mensagem nova é a última: já está à vista, a pastilha só a tapava. */ if (from.current > 1) setAbove(from.current); } }, [data]);
  // Só fica lida quando está mesmo à vista: com a janela aberta e no fim da conversa.
  const atEnd = () => { const el = box.current; return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 80; };
  const read = () => { if (data && chat.unread && !chat.request && document.visibilityState === 'visible' && atEnd()) fire('markRead', { id }); };
  useEffect(() => { read(); if (data && chat.unread && from.current !== undefined && !(document.visibilityState === 'visible' && atEnd())) setFirstNew(fresh(chat.unread)); }, [chat.unread, chat.request, id, list.length, !!data]);
  useEffect(() => { document.addEventListener('visibilitychange', read); return () => document.removeEventListener('visibilitychange', read); }, [chat.unread, chat.request, id, !!data]);
  // Se as novas começam acima do que se vê, oferece-se ir lá. Quando a marca entra no ecrã, a oferta já não faz falta.
  useLayoutEffect(() => { if (!above) return; const mark = box.current?.querySelector('.b-novas'); if (mark && mark.getBoundingClientRect().top >= box.current!.getBoundingClientRect().top) setAbove(0); }, [firstNew, above]);
  useEffect(() => () => { if (procurar.get() === id) procurar.set(''); }, [id]);
  // Ctrl+F procura na conversa. Com ela já aberta, um segundo Ctrl+F é o do navegador.
  useEffect(() => { if (compact || !podeProcurar(chat)) return; const key = (e: KeyboardEvent) => { if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'f' || procurar.get() === id || document.querySelector('dialog[open]')) return; e.preventDefault(); procurar.set(id); }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, [id, compact, chat.secret]);
  // Ao carregar mensagens antigas, o que se estava a ler fica no mesmo sítio.
  // O que eu acabei de enviar fica sempre à vista, mesmo que estivesse a ler mais acima.
  const tail = useRef<string>(undefined); useLayoutEffect(() => { const l = list.at(-1); if (!l) return; if (tail.current && tail.current !== l.id && l.mine && l.kind !== 'sistema' && !before.current) stick.current = true; tail.current = l.id; }, [list.at(-1)?.id]);
  useLayoutEffect(() => { const el = box.current; if (!el) return; if (before.current) { el.scrollTop = el.scrollHeight - before.current; if (!isPlaceholderData) before.current = 0; } else if (stick.current && !target.current) el.scrollTop = el.scrollHeight; if (target.current) tryJump(target.current); }, [list.length, list.at(-1)?.id, waiting.length, sending.lista.length, !!writing, isPlaceholderData, isFetching, error, data?.next, take]);
  useEffect(() => { const el = box.current; if (!el || typeof ResizeObserver === 'undefined') return; const o = new ResizeObserver(() => { if (stick.current && !target.current) el.scrollTop = el.scrollHeight; }); for (const k of el.children) o.observe(k); /* A própria caixa também: quando o teclado abre ou a caixa de escrever cresce, a última mensagem continua à vista. */ o.observe(el); return () => o.disconnect(); }, [list.length, /* O que ainda vai a caminho também cresce: a fotografia só ganha altura depois de medida. */ waiting.length, sending.lista.length]);
  function tryJump(key: string, by?: string, retryFailed = false) {
    // O último pedido de salto prevalece, mesmo enquanto se mostram dados anteriores.
    target.current = key;
    const el = box.current?.querySelector(`[data-id="${CSS.escape(key)}"]`);
    if (el) {
      target.current = undefined; stick.current = false;
      const far = Math.abs(el.getBoundingClientRect().top) > innerHeight * 4, o = box.current!, r = el.getBoundingClientRect(), b = o.getBoundingClientRect();
      o.scrollBy({ top: r.top - b.top - Math.max(48, (b.height - r.height) / 2), behavior: by && !far && !still() ? 'smooth' : 'auto' });
      setFound(key); const src = by && box.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(by)}"]`); if (src) motor.trace?.(src, el as HTMLElement);
      clearTimeout(highlightTimer.current); highlightTimer.current = setTimeout(() => setFound(undefined), 1800); return;
    }
    if (isFetching || isPlaceholderData) return;
    if (error) {
      if (retryFailed) { void refetch({ cancelRefetch: false }); return; }
      target.current = undefined; toast(t('Não foi possível carregar as mensagens para localizar esta mensagem. Tenta novamente.')); return;
    }
    if (!data) return;
    if (data.next && take < 1500) { setTake(Math.min(1500, take * 3)); return; }
    target.current = undefined; toast(t('Não foi possível localizar esta mensagem nas mensagens disponíveis.'));
  }
  const latest = useRef(tryJump); latest.current = tryJump;
  const acts = useMemo<Acts>(() => ({ reply: (m, text) => { setEdit(undefined); setReply({ m, text: text || gistOf(m) }); }, edit: (m, text) => { setReply(undefined); setEdit({ m, text }); }, forward: (m) => openForward(m), jump: (k, by) => latest.current(k, by, true), pick: (k) => setSel((l) => (!l ? [k] : l.includes(k) ? l.filter((x) => x !== k) : [...l, k].slice(0, 100))) }), []);
  const scroll = () => { const el = box.current!; const far = el.scrollHeight - el.scrollTop - el.clientHeight; const end = far < 80; if (end && !stick.current) read(); stick.current = end; setBelow(far > 400); if (above) { const mark = el.querySelector('.b-novas'); if (mark && mark.getBoundingClientRect().top >= el.getBoundingClientRect().top) setAbove(0); } if (el.scrollTop < 120 && data?.next && !isPlaceholderData && take < 1500) { before.current = el.scrollHeight - el.scrollTop; setTake((n) => Math.min(1500, n + 100)); } };
  // Por dias. A chave é o próprio dia: ao carregar mensagens antigas nada se desmonta.
  const days = useMemo(() => { const out: { m: Message; i: number }[][] = []; list.forEach((m, i) => (i && sameDay(list[i - 1]!.at, m.at) ? out.at(-1)!.push({ m, i }) : out.push([{ m, i }]))); return out; }, [data]);
  const theme = themed(chat.theme), writer = chat.people.find((p) => p.id === writing?.who) ?? chat.typing, seen = list.findLast((m) => m.mine && !m.deleted && m.kind !== 'sistema' && (chat.isGroup ? m.readBy.length > 0 : m.status === 'lida'))?.id;
  const sendEpoch = sessionDraftEpoch();
  const submit = (o: Partial<Outgoing> & { body?: SecretBody }) => { void (async () => { const { body, ...rest } = o; try { const input: Outgoing = { chat: id, text: '', ...(reply && { reply: reply.m.id }), ...rest }; if (secret) { input.cipher=await sealFor(secret,id,body??{text:input.text});input.text='';delete input.kind;if(body?.file)input.media=[{id:body.file.id,kind:'ficheiro'}]; } if(sendEpoch!==sessionDraftEpoch())return; stick.current = true; if(input.place){if(!navigator.onLine)throw new Error(t('A localização não é guardada para enviar mais tarde. Liga-te à Internet e tenta novamente.'));const generation=locationGeneration.current,sent=await rpc('sendMessage',{...input,actor:me.id,key:crypto.randomUUID().replaceAll('-','').slice(0,20)});if(sent.place?.live&&locationGeneration.current===generation){liveCaptures.current.add(sent.id);followPlace(sent.id,sent.place.live);}await queryClient.invalidateQueries({queryKey:['chats']});}else sendLater(me.id,input); setReply((r) => (r === reply ? undefined : r)); } catch (e) { toast((e as Error).message); } })(); };
  /** Os ficheiros sobem à vista, um a um. Se falhar a meio, tentar outra vez continua onde ficou. */
  const sendFiles = (l: File[], o: { once?: boolean | undefined; asFile?: boolean | undefined; text?: string | undefined; kind?: 'voz'; dur?: number } = {}) => {
    const files = l.slice(0, 10), text = (o.text ?? '').trim(), media: NonNullable<Outgoing['media']> = []; let done = 0; stick.current = true; setReply((r) => (r === reply ? undefined : r));
    void sending.comecar(files, { texto: o.once ? '' : text, umaVez: o.once, comoFicheiro: o.asFile }, async (went) => {
      for (; done < files.length; done++) { const f = files[done]!, part = (p: number) => went((done + Math.min(1, p)) / files.length); if (secret) submit({ body: { file: await sendSecretFile(f, o.dur), ...(text && !done && { text }) } }); else media.push(use(await send(f, { onProgress: part, ...(o.asFile && { asFile: true }) }))); part(1); }
      if (secret) return undefined; submit({ text: o.once ? '' : text, media, ...(o.kind && { kind: o.kind }), ...(o.once && { once: true }) }); return o.once || o.kind ? undefined : media[0]?.id;
    }).catch((e: Error) => toast(e.message));
  };
  // A mensagem a sério toma o lugar da que se mostrou enquanto os ficheiros subiam.
  useEffect(() => { for (const e of sending.lista) if (e.chegou && (list.some((m) => m.media[0]?.id === e.chegou) || waiting.some((w) => (w.error || !navigator.onLine) && w.input.media?.[0]?.id === e.chegou))) sending.tirar(e.key); }, [data, waiting.length, waiting.some((w) => w.error), sending.lista]);
  /** O que ainda dá para emendar: texto meu, com menos de um quarto de hora. */
  const fixable = () => list.findLast((m) => m.mine && !m.deleted && m.kind === 'texto' && !!m.text && Date.now() - m.at < 15 * 6e4);
  return (
    <>
      {!chat.isGroup && list.slice(-10).some(m=>!m.mine && /(foto|imagem|v[ií]deo)/i.test(m.text) && /(paga|divulg|public|espalh|ameaç|envio)/i.test(m.text)) && <Text kind="small">Chantagem com imagens? Não pagues nem envies mais. Guarda as mensagens, denuncia, bloqueia e fala com alguém de confiança ou com a APAV.</Text>}
      {chat.request && list.some(m=>!m.mine && /whats?app|telegram|snapchat|instagram|signal|wa\.me|t\.me/i.test(m.text)) && <Text kind="small">Estão a pedir-te para mudar de aplicação. Evita partilhar o teu número com desconhecidos.</Text>}
      {list.at(-1)?.call?.state==='perdida' && !list.at(-1)?.mine && chat.canWrite && !chat.request && <Button small onClick={()=>void import('./PlannedCalls').then(m=>m.openPlanCall(chat.id))}>Propor uma hora para ligar de volta</Button>}
      {seeking && <Suspense fallback={null}><Procura chat={chat} ir={(k) => tryJump(k, undefined, true)} fechar={() => procurar.set('')} /></Suspense>}
      {chat.pins[0] && <Pins chat={chat} jump={acts.jump} />}
      {secret && <SecretBar secret={secret} chat={chat} />}
      <div {...stylex.props(s.area, theme.style)} style={theme.vars}><div {...stylex.props(s.area)}>{secret && <Away />}
        <div ref={box} role="log" aria-label={t('Mensagens com {name}', { name: chat.name })} tabIndex={0} onScroll={scroll} {...stylex.props(s.scroll, compact && s.compact)}>
          <span {...stylex.props(s.push)} />{!data && <RowsSkeleton />}{data && !data.next && !chat.request && <Beginning chat={chat} secret={!!secret} compact={compact} wave={!list.length && !waiting.length && chat.canWrite && !secret ? (text) => submit({ text }) : undefined} />}{chat.vanish > 0 && !data?.next && <span {...stylex.props(s.note)}><Icon as={Clock} size={14} />{t('Aqui as mensagens desaparecem ao fim de {time}', { time: vanishName(chat.vanish).toLowerCase() })}</span>}
          {days.map((l) => <section key={new Date(l[0]!.m.at).toDateString()} aria-label={dayLabel(l[0]!.m.at)} className="b-dia">{secret || compact ? <span className="b-data">{dayLabel(l[0]!.m.at)}</span> : <button type="button" className="b-data" aria-label={t('{day}. Ir para outro dia', { day: dayLabel(l[0]!.m.at) })} onClick={() => void import('./msg-extras').then((m) => m.openJump(chat), () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.')))}>{dayLabel(l[0]!.m.at)}</button>}
            {l.map(({ m, i }) => <Fragment key={m.id}>{m.id === firstNew && <span className="b-novas">{t('Novas')}</span>}<Bubble m={m} chat={chat} first={!near(list[i - 1], m) || m.id === firstNew} last={!near(m, list[i + 1]) || list[i + 1]?.id === firstNew} found={found === m.id} secret={secret} acts={acts} compact={compact} seen={m.id === seen} sel={sel && sel.includes(m.id)} /></Fragment>)}</section>)}
          {waiting.filter((w) => (!w.sent || !list.some((m) => m.id === w.sent)) && (w.error || !sending.lista.some((e) => e.chegou && e.chegou === w.input.media?.[0]?.id))).map((w) => <Pending key={w.key} w={w} chat={chat} secret={secret} />)}
          {sending.lista.map((e) => <EnvioBolha key={e.key} e={e} tentar={() => void sending.corre(e.key).catch((x: Error) => toast(x.message))} apagar={() => sending.tirar(e.key)} />)}
          {(writing || chat.typing) && <div role="status" aria-label={writer ? t('{name} está a escrever…', { name: firstName(writer.name) }) : t('Está a escrever…')} {...stylex.props(s.writing)}>{writer && <Avatar who={writer} size={32} />}<div {...stylex.props(s.dots)} data-pontos>{[0, 160, 320].map((d) => <span key={d} {...stylex.props(s.dot, s.delay(d))} />)}</div></div>}
        </div>
        {above > 0 && !seeking && !chat.request && <Acima novas={above} ir={() => { const el = box.current!, mark = el.querySelector('.b-novas'); setAbove(0); if (mark) { stick.current = false; el.scrollBy({ top: mark.getBoundingClientRect().top - el.getBoundingClientRect().top - 16, behavior: still() ? 'auto' : 'smooth' }); } }} />}
        {(below || (chat.unread > 0 && !chat.request && !stick.current)) && <AoFundo novas={chat.request ? 0 : chat.unread} ultima={list.findLast((m) => !m.mine && m.kind !== 'sistema')} ir={() => { const el = box.current!, far = el.scrollHeight - el.scrollTop - el.clientHeight; stick.current = true; el.scrollTo({ top: el.scrollHeight, behavior: still() || far > innerHeight * 4 ? 'auto' : 'smooth' }); read(); }} />}
        </div>
      {sel && <Chosen chat={chat} ids={sel} list={list} close={() => setSel(undefined)} />}
      {!sel && later[0] && <button type="button" onClick={() => openScheduled(id)} {...stylex.props(s.above)} style={{ width: '100%' }}><Icon as={CalendarClock} size={17} /><span {...stylex.props(s.cut)} style={{ textAlign: 'left' }}><strong>{plural(later.length, 'mensagem agendada', 'mensagens agendadas')}</strong>, {later.length > 1 ? t('a primeira sai {when}', { when: whenLabel(later[0].at).toLowerCase() }) : t('sai {when}', { when: whenLabel(later[0].at).toLowerCase() })}</span><strong style={{ flexShrink: 0 }}>{t('Ver')}</strong></button>}
      {chat.request && <Request chat={chat} say={(text) => submit({ text })} />}
      {sel ? null : chat.canWrite ? !chat.request && <Writer key={edit?.m.id ?? 'novo'} chat={chat} secret={secret} compact={compact} submit={submit} sendFiles={sendFiles} fix={() => { const m = secret ? undefined : fixable(); if (m) { setReply(undefined); setEdit({ m, text: m.text }); } }} reply={reply} edit={edit} clear={() => { setReply(undefined); setEdit(undefined); }} /> : <p {...stylex.props(s.closed)}>{chat.kind === 'difusao' ? t('Só quem administra escreve aqui.') : chat.closed ? t('Esta conversa foi fechada.') : t('Desculpa, não podes responder a esta conversa.')}</p>}
      </div>
    </>
  );
}
/** O princípio da conversa: com quem se está a falar e, se ainda ninguém disse nada, um aceno à mão. */
function Beginning({ chat, secret, compact, wave }: { chat: Chat; secret: boolean; compact?: boolean | undefined; wave?: ((text: string) => void) | undefined }) {
  const p = chat.isGroup ? undefined : chat.people[0];
  return <div className="b-inicio">{chat.isGroup && !chat.photo && chat.people.length > 1 ? <span className="x-monte" aria-hidden style={INK}>{chat.people.slice(0, 5).map((k) => <Avatar key={k.id} who={k} size={48} />)}</span> : <Avatar who={chatFace(chat)} size={64} square={chat.isGroup} />}<strong>{chat.name}</strong>
    <p>{secret ? t('Só vocês os dois conseguem ler o que aqui escreverem.') : p ? [p.work, p.city].filter(Boolean).join(', ') || `@${p.handle}` : chat.about || plural(chat.people.length + 1, 'pessoa', 'pessoas')}</p>
    {(p || wave) && <div>{p && !compact && <GoButton small to={`/perfil/${p.handle}`}>{t('Ver perfil')}</GoButton>}{wave && <Button small variant="primary" onClick={() => wave('👋')}>{t('Dizer olá')}</Button>}</div>}{wave && <div className="x-frases" style={INK}>{(p ? ['Então, tudo bem?', 'Um café esta semana?', 'Como tens passado?'] : ['Olá a todos!', 'Quem anda por aí?', 'Bora combinar qualquer coisa?']).map((k) => <button key={k} type="button" onClick={() => wave(t(k))}>{t(k)}</button>)}</div>}</div>;
}
/** Só interessa responder a quem se conhece: mostra-se o que há em comum antes de decidir. */
function Request({ chat, say }: { chat: Chat; say: (text: string) => void }) {
  const go = useDo('answerRequest'), p = chat.people[0], x = chat.meet, both = x?.friends.map((k) => firstName(k.name)) ?? [], more = (x?.mutual ?? 0) - both.length;
  const facts = [both.length ? t('Amigos em comum: {names}', { names: both.join(', ') + (more > 0 ? ` +${count(more)}` : '') }) : t('Ainda não têm amigos em comum'), x?.groups.length && t('Também está em {names}', { names: x.groups.join(', ') }), x && t('No Lusorae desde {when}', { when: new Date(x.since).toLocaleDateString(locale, { month: 'long', year: 'numeric' }) })].filter(Boolean);
  return <section aria-label={t('Pedido de mensagem')} {...stylex.props(s.meet)}><div {...stylex.props(s.who)}>{p && <Avatar who={p} size={48} />}<div><strong>{t('{name} quer falar contigo', { name: chat.name })}</strong>{facts.map((k) => <Text key={String(k)} kind="small">{k}</Text>)}{x?.twin && <Text kind="small" style={s.warn}>{t('Tem o mesmo nome que um amigo teu, mas não é a mesma conta')}</Text>}</div></div>
    <div {...stylex.props(s.pair)}><Button full variant="no" disabled={go.isPending} onClick={() => go.mutate({ id: chat.id, on: false })}>{t('Recusar')}</Button><Button full variant="yes" disabled={go.isPending} onClick={() => go.mutate({ id: chat.id, on: true })}>{t('Aceitar')}</Button></div>
    <div {...stylex.props(s.row)}><Button small variant="text" disabled={go.isPending} onClick={() => void go.mutateAsync({ id: chat.id, on: true }).then(() => say(t('Olá! Já nos conhecemos?')), () => {})}>{t('Aceitar e perguntar quem é')}</Button><Button small variant="danger" disabled={go.isPending} onClick={() => go.mutate({ id: chat.id, on: false, block: true })}>{t('Bloquear')}</Button></div>
    <Text kind="small">{t('Só fica a saber que leste se aceitares. Até lá, tapamos as fotografias e os ficheiros.')}</Text></section>;
}
/** Várias mensagens escolhidas: o que se faz a uma faz-se a todas. */
function Chosen({ chat, ids, list, close }: { chat: Chat; ids: string[]; list: Message[]; close: () => void }) {
  const many = useDo('manyMessages'), rows = list.filter((m) => ids.includes(m.id)), open = rows.filter((m) => !m.deleted), send = open.filter((m) => m.kind !== 'cifrada' && m.kind !== 'local' && !m.place && !m.once && !m.game && !m.plan && !m.call), stars = open.length > 0 && open.every((m) => m.starred), words = open.filter((m) => m.text && m.kind !== 'cifrada');
  useEffect(() => { const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); }; addEventListener('keydown', esc); return () => removeEventListener('keydown', esc); }, []);
  const drop = () => { const all = rows.map((m) => m.id); many.mutate({ ids: all, do: 'apagar' }); toast(all.length === 1 ? t('Apagada só para ti.') : t('{n} mensagens apagadas só para ti.', { n: all.length }), { action: { label: t('Voltar atrás'), run: () => fire('manyMessages', { ids: all, do: 'repor' }) } }); close(); };
  return <div role="toolbar" aria-label={t('Mensagens escolhidas')} {...stylex.props(s.sel)}><IconButton label={t('Deixar de escolher')} icon={X} onClick={close} /><strong role="status" {...stylex.props(s.cut)}>{ids.length ? plural(ids.length, 'escolhida', 'escolhidas') : t('Toca nas mensagens')}</strong>
    <IconButton label={t('Copiar texto')} icon={Copy} disabled={!words.length} onClick={() => { void copy(words.map((m) => (words.length > 1 ? `${m.mine ? t('Tu') : m.from.name}: ${m.text}` : m.text)).join('\n')).then(() => toast(t('Copiado.'))); close(); }} /><IconButton label={stars ? t('Tirar as estrelas') : t('Marcar com estrela')} icon={Star} filled={stars} disabled={!open.length} onClick={() => { many.mutate({ ids: open.map((m) => m.id), do: stars ? 'semEstrela' : 'estrela' }); close(); }} />
    {!chat.secret && <IconButton label={t('Reencaminhar')} icon={Forward} disabled={!send.length || send.length > 20 || open.some(m=>m.kind==='local'||m.place)} onClick={() => { openForward(send); close(); }} />}<IconButton label={t('Apagar para mim')} icon={Trash2} bad disabled={!rows.length} onClick={drop} /></div>;
}
/** Conversa secreta: quando se sai da janela, tapa-se o que lá está. */
function Away() {
  const [away, setAway] = useState(false); useEffect(() => { const out = () => setAway(true), back = () => setAway(false); addEventListener('blur', out); addEventListener('focus', back); return () => { removeEventListener('blur', out); removeEventListener('focus', back); }; }, []);
  return away && <div {...stylex.props(s.hidden)}><Icon as={Lock} size={30} />{t('Tapada enquanto não estás aqui')}</div>;
}
function Pins({ chat, jump }: { chat: Chat; jump: (id: string) => void }) { const [i, setI] = useState(0), p = chat.pins[i % chat.pins.length]!; return <button type="button" aria-label={t('Mensagem fixada: {text}', { text: spoken(p.text) })} onClick={() => { jump(p.id); setI(i + 1); }} {...stylex.props(s.banner)} style={{ flexWrap: 'nowrap' }}><Icon as={Pin} size={16} /><span {...stylex.props(s.cut)}>{spoken(p.text)}</span>{chat.pins.length > 1 && <Text kind="small" as="span">{(i % chat.pins.length) + 1}/{chat.pins.length}</Text>}</button>; }
function SecretBar({ secret, chat }: { secret: Secret; chat: Chat }) {
  if (secret.elsewhere) return <div {...stylex.props(s.banner)}><Icon as={Lock} size={17} /><Text style={s.grow}>{t('Esta conversa está ligada a outro aparelho teu. Se a trouxeres para aqui, as mensagens antigas ficam só no outro.')}</Text><Button variant="yes" small onClick={secret.useHere}>{t('Usar aqui')}</Button></div>;
  return <div {...stylex.props(s.banner)} style={{ gap: 4 }}><Icon as={Lock} size={17} style={s.lock} /><Text kind="muted" style={[s.grow, secret.changed && s.warn]}>{!secret.peer ? t('À espera que {name} abra a conversa. Até lá não dá para enviar.', { name: chat.name }) : secret.changed ? t('A chave de {name} mudou desde que a confirmaste. Confirmem outra vez.', { name: chat.name }) : secret.checked ? t('Cifrada de ponta a ponta e confirmada') : t('Cifrada de ponta a ponta')}</Text>{chat.vanish ? <Button small variant="text" icon={Clock} onClick={() => openVanish(chat.id, chat.vanish)}>{vanishName(chat.vanish)}</Button> : <IconButton label={t('Mensagens temporárias')} icon={Clock} size={18} onClick={() => openVanish(chat.id, chat.vanish)} />}{secret.code && <Button small variant="text" aria-label={t('Código de segurança')} onClick={() => openSafety(secret, chat)}>{t('Código')}</Button>}</div>;
}

interface WriterProps { chat: Chat; secret?: Secret | undefined; compact?: boolean | undefined; submit: (o: Partial<Outgoing> & { body?: SecretBody }) => void; sendFiles: (l: File[], o?: { once?: boolean | undefined; asFile?: boolean | undefined; text?: string | undefined; kind?: 'voz'; dur?: number }) => void; /** Emendar a última que escrevi, se ainda for a tempo. */ fix: () => void; reply?: { m: Message; text: string } | undefined; edit?: { m: Message; text: string } | undefined; clear: () => void }
/** Datas que já se dispensaram: não se volta a propor a mesma. */
const waved = new Set<string>();
/** Uma linha por cima do campo, só quando ajuda: a pessoa pode estar a dormir, pediu sossego, ou acabou de se combinar um dia. */
function Hints({ chat, text, secret, later }: { chat: Chat; text: string; secret: boolean; later: (at: number) => void }) {
  const [, again] = useState(0), who = chat.isGroup ? undefined : chat.people[0], now = Date.now(), m = chat.last, plan = m && !secret && !text && m.kind === 'texto' && !m.deleted && now - m.at < 864e5 && !waved.has(m.id) ? whenIn(m.text, m.at) : undefined;
  if (who && text.trim() && !secret && smallHours(now) && !who.online) return <div {...stylex.props(s.above)}><span {...stylex.props(s.grow)}>{t('São {time}. {name} pode estar a dormir.', { time: new Date(now).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }), name: firstName(who.name) })}</span><Button small icon={CalendarClock} onClick={() => later(morning(now))}>{t('Enviar às 9h')}</Button></div>;
  if (who && text.trim() && chat.calm) return <div {...stylex.props(s.above)}><span {...stylex.props(s.grow)}>{t('{name} está em sossego. A mensagem chega, mas não toca.', { name: firstName(who.name) })}</span></div>;
  if (!plan || plan.at < now) return null; const drop = () => { waved.add(m!.id); again((n) => n + 1); };
  return <div {...stylex.props(s.above)}><span {...stylex.props(s.grow)}>{t('Combinaram {what}?', { what: whenLabel(plan.at).toLowerCase() })}</span><Button small icon={CalendarPlus} onClick={() => openEventForm({ start: plan.at, ...(plan.what && { name: plan.what }), done: (id) => { drop(); if (who) void rpc('inviteToEvent', { id, who: [who.id] }).then(() => toast(t('Encontro marcado. {name} já tem o convite.', { name: firstName(who.name) })), (e: Error) => toast(e.message)); } })}>{t('Marcar encontro')}</Button><IconButton label={t('Agora não')} icon={X} size={18} onClick={drop} /></div>;
}
function Writer({ chat, secret, compact, submit, sendFiles, fix, reply, edit, clear }: WriterProps) {
  const id = chat.id, me = useMe(), key = draftKey(me.id, chat), [epoch] = useState(sessionDraftEpoch), [text, setText] = useState(edit?.text ?? drafts.get()[key] ?? ''), now = useRef(text), [rec, setRec] = useState(false), field = useRef<WriteRef>(null), form = useRef<HTMLFormElement>(null), told = useRef(0), [busy, setBusy] = useState(false), [ideas, setIdeas] = useState<string[]>(), save = useDo('editMessage', { done: clear });
  const token=useRef(Symbol());
  const write = (v: string) => { setText(v); now.current = v; markDraftActivity(epoch,token.current,me.id,edit?v!==edit.text:!!v.trim()); if (v && Date.now() - told.current > 3000) { told.current = Date.now(); void rpc('typing', { id }).catch(() => {}); } };
  useEffect(() => { if (reply || edit) field.current?.focus(); }, [reply, edit]);
  useEffect(() => setIdeas(undefined), [chat.last?.id]);
  // O rascunho guarda-se quando se para de escrever e ao sair da conversa.
  useEffect(() => { if (edit) return; const k = setTimeout(() => {saveDraft(epoch,key,text);markDraftActivity(epoch,token.current,me.id,false);}, 500); return () => clearTimeout(k); }, [text, key, edit]); useEffect(() => () => {if(!edit)saveDraft(epoch,key,now.current);markDraftActivity(epoch,token.current,me.id,false);}, [key]);
  const done = () => { setText(''); now.current = ''; saveDraft(epoch,key, ''); markDraftActivity(epoch,token.current,me.id,false); setIdeas(undefined); };
  const go = async (e?: FormEvent) => { e?.preventDefault(); const v = text.trim(); if (!v) return; if (!await sureToSay(v,t('Enviar na mesma'))) return; if (!edit && sharesKey(v) && !await sureToTell(chat.name)) return; if (edit) { void (async () => { try { save.mutate({ id: edit.m.id, text: secret ? '.' : v, ...(secret && { cipher: await sealFor(secret, id, { text: v }) }) }); } catch (x) { toast((x as Error).message); } })(); return; } const typed = form.current?.querySelector('textarea'); if (typed) motor.send?.(typed); submit({ text: v }); done(); field.current?.focus(); };
  /** Fotografias e vídeos veem-se antes de seguir. O que estava escrito vai como legenda. */
  const preview = (list: File[], once = false) => { if (!list.length) return; if (list.some((f) => !/^(image|video)\//.test(f.type))) return void files(list); openBeforeSend(list, { text: now.current, once, plain: !!secret, to: chat.name, send: (x) => files(x.files, { once: x.once, asFile: x.asFile, text: x.text }) }); };
  const files = (list: File[], o: { once?: boolean; asFile?: boolean; text?: string } = {}) => { if (!list.length) return; sendFiles(list, { ...o, text: o.text ?? now.current }); if (!o.once) done(); field.current?.focus(); };
  // Com o campo vazio, a seta para cima emenda a última mensagem; Esc larga a resposta ou a emenda.
  const key2 = (e: Tecla) => { if (e.key === 'ArrowUp' && !text && !edit && !e.shiftKey && !e.altKey) { e.preventDefault(); fix(); } else if (e.key === 'Escape' && (reply || edit)) { e.preventDefault(); clear(); } };
  const canPlace=!me.minor&&!secret&&chat.kind==='privada'&&!chat.request&&chat.canWrite&&chat.people.some(p=>p.id!==me.id&&p.friendship==='amigo');
  const place = async (live?: number) => { try { if(!canPlace)return;if(!navigator.onLine)throw new Error(t('A localização não é guardada para enviar mais tarde.'));if(!await ask({title:t('Partilhar localização?'),text:live?t('Este amigo poderá ver a tua localização durante uma hora enquanto esta conversa estiver aberta. Podes parar a qualquer momento.'):t('Este amigo poderá ver a tua localização até 24 horas. Podes retirar a partilha quando quiseres.'),yes:t('Partilhar'),no:t('Cancelar')}))return;const p=await where();submit({place:{...p,...(live&&{live})}}); } catch (x) { toast((x as Error).message); } };
  const schedule = () => { const v = text.trim(); if (!v) return toast(t('Escreve primeiro a mensagem.')); openWhen(t('Agendar mensagem'), t('Agendar'), (at) => { submit({ text: v, at }); done(); }); };
  const suggest = async () => { setBusy(true); try { setIdeas((await rpc('assist', { do: 'responder', chat: id })).options); } catch (x) { toast((x as Error).message); } setBusy(false); };
  return (
    <div className="b-caixa" onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); }} onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); preview([...e.dataTransfer.files]); } }}>
      {!!ideas?.length && <div {...stylex.props(s.above, s.ideas)}>{ideas.map((x) => <Button key={x} small onClick={() => { write(x); setIdeas(undefined); field.current?.focus(); }}>{x}</Button>)}<IconButton label={t('Fechar sugestões')} icon={X} size={17} onClick={() => setIdeas(undefined)} /></div>}
      {(reply || edit) && <Citar m={(edit ?? reply)!.m} text={(edit ?? reply)!.text} edit={!!edit} clear={clear} />}
      <Hints chat={chat} text={edit ? '' : text} secret={!!secret} later={(at) => { submit({ text: text.trim(), at }); done(); toast(t('Combinado, sai de manhã.')); }} />
      <form ref={form} onSubmit={(e) => void go(e)} {...stylex.props(s.form)}>
        {!edit && !rec && <Menu label={t('Juntar à mensagem')} icon={Plus} items={() => [
          { label: t('Galeria'), tile: true, icon: Pic, run: () => void pick('image/*,video/*', true).then((l) => preview(l)) }, canRecord() && { label: t('Câmara'), tile: true, icon: Camera, run: () => openRecorder('video', (f) => files([f])) }, { label: t('Ficheiro'), tile: true, icon: FileText, run: () => void pick('', true).then((l) => files(l, { asFile: true })) },
          !secret && { label: t('GIF'), tile: true, icon: ImagePlay, run: () => pickGif((gif) => submit({ gif, kind: 'gif' })) }, !secret && { label: t('Jogar'), tile: true, icon: GameIcon, run: () => openGames(id) }, !secret && canCall(chat) && { label: t('Marcar uma chamada'), icon: CalendarPlus, run: () => openPlanCall(id) },
          ...(secret ? [] : [{ label: t('Ver uma vez'), note: t('Desaparece depois de aberta'), icon: EyeOff, run: () => void pick('image/*,video/*').then((l) => preview(l, true)) }, ...(canPlace?[{ label: t('Onde estou'), tile: true, icon: MapPin, run: () => void place() }, { label: t('Mostrar onde ando, durante uma hora'), note: t('Só enquanto esta conversa estiver aberta'), icon: MapPin, run: () => void place(60) }]:[]), { label: t('Sondagem'), tile: true, icon: BarChart3, run: () => show((close) => <PollMaker onClose={close} onDone={(q, poll) => submit({ text: q, poll, kind: 'sondagem' })} />) }, { label: t('Autocolante'), tile: true, icon: Sticker, run: () => show((close) => <StickerPick onClose={close} onPick={(x) => submit({ text: x, kind: 'autocolante' })} />) }, { label: t('Agendar envio'), icon: CalendarClock, run: schedule }, { label: t('Sugerir respostas'), icon: ScanText, run: () => void suggest() }]),
          compact && { label: t('Emojis'), icon: Smile, run: () => show((close) => <EmojiPick onClose={close} onPick={(x) => field.current?.insert(x)} />) },
        ]} />}
        {!rec && <Write ref={field} up all={chat.canAll} label={edit ? t('Editar mensagem') : t('Escreve uma mensagem')} value={text} placeholder={t('Mensagem')} maxLength={8000} onChange={write} onSend={() => void go()} onKeyDown={key2} style={s.input} onPaste={(e) => { const f = [...e.clipboardData.files]; if (f.length) { e.preventDefault(); preview(f); } }} />}
        {!compact && !rec && <IconButton label={t('Emojis')} icon={Smile} onClick={() => show((close) => <EmojiPick onClose={close} onPick={(x) => field.current?.insert(x)} />)} />}
        {text.trim() || edit || !canRecord() ? <IconButton type="submit" label={edit ? t('Guardar') : t('Enviar')} icon={SendHorizontal} disabled={!text.trim() || busy} style={s.send} /> : <VoiceNote busy={busy} once={!secret} onLive={setRec} onDone={(f, dur, words, once) => sendFiles([f], { kind: 'voz', text: words, dur, once })} />}
      </form>
    </div>
  );
}
/** A que se responde, ou o que se emenda: quem o disse, o que era e a fotografia que levava. */
function Citar({ m, text, edit, clear }: { m: Message; text: string; edit: boolean; clear: () => void }) {
  const look = m.once || edit ? undefined : m.media.find((x) => x.kind === 'foto');
  return <div className="b-citar"><Icon as={edit ? Pencil : CornerUpLeft} size={18} /><span><strong>{edit ? t('A emendar') : t('Resposta a {name}', { name: m.mine ? t('ti') : m.from.name })}</strong><span>{text}</span></span>{look && <span className="b-mini"><Photo id={look.id} alt="" /></span>}<IconButton label={t('Cancelar')} icon={X} size={18} onClick={clear} /></div>;
}
