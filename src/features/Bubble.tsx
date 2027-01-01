import * as stylex from '@stylexjs/stylex';
import './chat.css';
import { ListChecks, MessageCircleReply, BellRing, Ban, CircleCheck, Circle, Clock, Copy, CornerUpLeft, Ellipsis, EyeOff, Flag, Forward, Info, Languages, Lock, MapPin, Mic, Pencil, Phone, PhoneMissed, Pin, Plus, SmilePlus, Star, Trash2, TriangleAlert, Video as VideoIcon } from 'lucide-react';
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Chat, MediaUse, Message, Reaction } from '../../core/types';
import { rpc } from '../api/backend';
import { fire, touch, useDo } from '../api/queries';
import { useSecretFile, useUnsealed, type Secret, type SecretBody, type SecretFile } from '../lib/e2e';
import { stopPlace } from '../lib/live-place';
import { peaks } from '../lib/media';
import { KINDS, REACTION } from '../lib/reactions';
import { translate } from '../lib/translate';
import { clock, copy, span } from '../lib/util';
import { locale, t } from '../lib/i18n';
import { spoken } from '../lib/spoken';
import { bp, c } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Avatar, Button, Go, Icon, PAPERS } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Faces } from '../ui/Faces';
import { Line, Menu, Stack, Text, type Items } from '../ui/kit';
import { MapView } from '../ui/Map';
import { Audio, FileRow, Gallery, Video } from '../ui/media';
import { feel } from '../lib/touch';
import { swipeRight } from '../ui/gesture';
import { useMediaUrl } from '../ui/media-url';
import { show } from '../ui/modal';
import { Rich } from '../ui/Rich';
import { toast } from '../ui/toast';
import { openEmojis } from './abrirEmojis';
import { call } from './call-state';
import { openInfo } from './chat-extras';
import { useOpenChat } from './people';
import { gistOf, left, ONCE } from './chat-lib';
import { colante } from './colante';
import { GameBubble } from './Game';
import { PlanBubble } from './PlannedCalls';
import { Poll } from './PostCard';
import { openReport } from './Report';
import { Gif } from './Words';
import { MsgState } from './MsgState';
import { emPrivado } from './conversa/estado';
import { manter } from './conversa/manter';
import { Colado, Recado } from './conversa/recado';
import { comVontade } from './conversa/texto';

const s = stylex.create({ seenBy: { display: 'inline-flex', alignItems: 'center', gap: 8 }, seenSay: { fontSize: 12 },
  hint: { position: 'absolute', left: -44, top: '50%', display: 'grid', placeItems: 'center', width: 34, height: 34, marginTop: -17, borderRadius: '50%', backgroundColor: c.solid, color: c.onSolid, opacity: 'var(--puxo, 0)', scale: 'calc(.5 + var(--puxo, 0) * .5)', pointerEvents: 'none' },
  line: { position: 'relative', touchAction: 'pan-y pinch-zoom', display: 'flex', alignItems: 'flex-end', gap: 8, marginTop: 2 }, first: { marginTop: 8 }, mineLine: { flexDirection: 'row-reverse' }, gutter: { width: 30, flexShrink: 0 }, gutterUp: { marginBottom: 22 }, stack: { display: 'grid', justifyItems: 'start', maxWidth: 'min(78%, 520px)', userSelect: { default: null, '@media (pointer: coarse)': 'none' }, WebkitTouchCallout: 'none' }, mineStack: { justifyItems: 'end' },
  bubble: { position: 'relative', overflow: 'hidden', maxWidth: '100%', color: c.ink, fontSize: 16, lineHeight: 1.4, transitionProperty: 'box-shadow', transitionDuration: '460ms' }, mine: { backgroundColor: 'var(--minha, light-dark(#14171f, #383d49))', color: c.onSolid }, calmMine: { backgroundColor: 'light-dark(#e2e6ed, #2b2f3a)', color: c.ink }, off: { fontStyle: 'italic', opacity: 0.75 },
  text: { paddingBlock: 10, paddingInline: 16, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }, sticker: { fontSize: 61, lineHeight: 1.1, paddingBlock: 4 }, media: { width: { default: 300, [bp.phone]: 250 }, marginTop: -12, maxWidth: '100%' }, pad: { padding: 12, width: { default: 300, [bp.phone]: 256 }, maxWidth: '100%', display: 'grid', gap: 8 },
  quoteName: { display: 'block', fontWeight: 700 }, quoteText: { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', opacity: 0.85 },
  note: { display: 'flex', alignItems: 'center', gap: 8, paddingInline: 12, paddingTop: 8, fontSize: 12, fontWeight: 600, opacity: 0.8 }, foot: { display: 'flex', alignItems: 'center', gap: 4, minHeight: 20, paddingInline: 6, color: c.muted, fontSize: 12 }, read: { color: c.link }, kept: { color: c.saved },
  reacts: { display: 'flex', gap: 4, marginTop: -10, zIndex: 1, paddingInline: 12 }, react: { display: 'inline-flex', alignItems: 'center', gap: 4, minHeight: 32, paddingInline: 8, borderRadius: 99, backgroundColor: { default: c.paper, ':hover': c.hover }, color: c.second, boxShadow: '0 0 0 2px var(--sala)', fontSize: 13, fontWeight: 700 }, reactOn: { color: c.onSolid, backgroundColor: { default: c.solid, ':hover': c.solidHover } },
  tools: { display: 'flex', alignSelf: 'center', padding: 2, borderRadius: 99, backgroundColor: c.paper, boxShadow: `0 0 0 1px ${c.edge}`, transitionProperty: 'opacity', transitionDuration: '180ms', opacity: { default: 0, ':focus-within': 1, ':has([aria-expanded=true])': 1 }, pointerEvents: { default: null, '@media (pointer: coarse)': 'none' }, width: { default: null, '@media (pointer: coarse)': 0 }, overflow: { default: null, '@media (pointer: coarse)': 'hidden' }, position: { default: null, '@media (pointer: coarse)': 'absolute' } }, tool: { display: 'grid', placeItems: 'center', width: 36, height: 36, borderRadius: '50%', color: c.muted, backgroundColor: { default: 'transparent', ':hover': c.hover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link },
  open: { display: 'flex', alignItems: 'center', gap: 8, padding: 16, fontWeight: 600, color: 'inherit', textAlign: 'left' }, once: { maxWidth: '100%', maxHeight: '70dvh', marginInline: 'auto', borderRadius: 12 }, script: { fontSize: 13, opacity: 0.9, whiteSpace: 'pre-line' }, link: { fontWeight: 700, fontSize: 13, color: 'inherit', textDecorationLine: 'underline' },
  choose: { position: 'absolute', zIndex: 2, inset: 0, borderRadius: 12, backgroundColor: 'transparent', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link }, chosen: { backgroundColor: 'light-dark(#1f55ad1f, #7f9dff2e)' }, tickBox: { order: -1, flexShrink: 0, alignSelf: 'center', color: c.muted, marginInline: 2 }, tickMine: { order: 1, marginRight: 'auto' }, was: { color: 'inherit', textDecorationLine: 'underline' },
});
/** Junta às classes do StyleX as de `chat.css`. */
const skin = (x: { className?: string; style?: unknown }, more: (string | false)[]) => ({ ...x, className: `${x.className ?? ''} ${more.filter(Boolean).join(' ')}` }) as { className: string };
/** Uma mensagem só com um a três emojis vê-se em grande, sem bolha. */
const onlyEmoji = (v: string) => /^(?:\p{Extended_Pictographic}(?:\ufe0f|\p{Emoji_Modifier})*(?:\u200d\p{Extended_Pictographic}(?:\ufe0f|\p{Emoji_Modifier})*)*\s?){1,3}$/u.test(v);
export interface Acts { reply(m: Message, text?: string): void; edit(m: Message, text: string): void; forward(m: Message): void; /** `by` é a resposta de onde se parte. */ jump(id: string, by?: string): void; /** Escolhe ou deixa de escolher, para tratar várias de uma vez. */ pick(id: string): void }
interface Props { m: Message; chat: Chat; first: boolean; last: boolean; found: boolean; secret?: Secret | undefined; acts: Acts; compact?: boolean | undefined; /** É a última que a outra parte já leu: mostra-se a cara de quem leu. */ seen?: boolean; /** Só existe enquanto se escolhem mensagens. */ sel?: boolean | undefined }
const STATUS = { enviada: ['Enviada'], entregue: ['Entregue'], lida: ['Lida'], agendada: ['Agendada'] } as const;

function Once({ m }: { m: Message }) {
  const voice = m.onceKind === 'audio', open = useDo('openOnce', { done: (media) => show((close) => <Dialog title={voice ? t('Ouvir uma vez') : t('Ver uma vez')} onClose={close}><Stack>{voice ? <Audio m={media} auto /> : <OnceView m={media} />}<Text kind="muted">{voice ? t('Quando fechares, desaparece. Aqui podes repetir as vezes que quiseres.') : t('Quando fechares, desaparece. Quem recebe pode sempre fotografar o ecrã.')}</Text></Stack></Dialog>) }), by = m.openedBy ?? [];
  return <button type="button" disabled={m.once === 'aberta' || m.mine || open.isPending} onClick={() => open.mutate({ id: m.id })} {...stylex.props(s.open)}><Icon as={voice ? Mic : EyeOff} /><span>{m.mine ? t(ONCE[m.onceKind ?? 'foto']) : m.once === 'aberta' ? voice ? t('Já foi ouvida') : t('Já foi vista') : voice ? t('Ouvir uma única vez') : t('Abrir uma única vez')}{m.mine && <span {...stylex.props(s.script)} style={{ display: 'block', fontWeight: 400 }}>{by.length ? by.length === 1 ? by[0]!.at ? t('{name} abriu às {time}', { name: by[0]!.who.name, time: clock(by[0]!.at) }) : t('{name} abriu', { name: by[0]!.who.name }) : t('{n} pessoas abriram', { n: by.length }) : t('Ainda por abrir')}</span>}</span></button>;
}
function OnceView({ m }: { m: MediaUse }) { const src = useMediaUrl(m.id); return !src ? null : m.kind === 'video' ? <Video m={m} auto whole style={s.once} /> : <img src={src} alt={m.alt||t('Fotografia sem descrição')} {...stylex.props(s.once)} />; }
function Place({ m }: { m: Message }) {
  const p=m.place!,deadline=Math.min(p.live??Infinity,m.at+86400000),[now,setNow]=useState(Date.now()),[mapOn,setMapOn]=useState(false),[stopped,setStopped]=useState(false),expired=stopped||deadline<=now,stop=useDo('movePlace');
  useEffect(()=>{const timer=setTimeout(()=>setNow(Date.now()),Math.max(0,deadline-Date.now())+10);return ()=>clearTimeout(timer)},[deadline]);
  // Não retomar GPS automaticamente ao reabrir a aplicação. A captura em direto começa na ação de envio.
  useEffect(()=>{if(m.mine&&p.live&&expired)stopPlace(m.id)},[m.id,expired]);
  if(expired)return <div {...stylex.props(s.pad)}>{t('A partilha de localização terminou.')}</div>;
  return <div {...stylex.props(s.pad)}><Line gap={8}><Icon as={MapPin} size={16}/><strong>{p.label||(p.live?t('Onde estou agora'):t('Localização'))}</strong></Line><span {...stylex.props(s.script)}>{t('Até às {time}',{time:clock(deadline)})}</span>{mapOn?<><MapView height="170px" zoom={9} maxZoom={11} key={`${p.lat},${p.lng}`} spots={[{id:m.id,lat:p.lat,lng:p.lng,label:p.label??m.from.name,draw:<Avatar who={m.from} size={32}/>}]}/><Button small onClick={()=>setMapOn(false)}>{t('Fechar mapa externo')}</Button></>:<><span {...stylex.props(s.script)}>{t('Abrir o mapa comunica o IP e a região consultada ao OpenStreetMap.')}</span><Button small onClick={()=>setMapOn(true)}>{t('Mostrar mapa externo')}</Button></>}{m.mine&&<Button variant="danger" small onClick={()=>{stopPlace(m.id);setStopped(true);stop.mutate({id:m.id,stop:true},{onError:()=>setStopped(false)});}}>{t('Retirar localização')}</Button>}</div>;
}

/** Quando uma mensagem de voz acaba e a seguinte também é de voz, toca-se logo essa. */
const onward = (e: { currentTarget: HTMLElement }) => { const here = e.currentTarget.closest('[data-id]'), all = [...here?.closest('[role=log]')?.querySelectorAll('[data-id]') ?? []], next = all[all.indexOf(here!) + 1]; next?.querySelector<HTMLButtonElement>('[data-voz] button')?.click(); };
function Voice({ m, text }: { m: MediaUse; text: string }) {
  const [on, setOn] = useState(false), [wave, setWave] = useState<number[]>(), src = useMediaUrl(m.id), words = text;
  useEffect(() => { if (!src) return; let live = true; void peaks(m.id, src).then((l) => { if (live) setWave(l); }); return () => { live = false; }; }, [src, m.id]);
  return <div data-voz onEndedCapture={onward} {...stylex.props(s.pad)}><Audio m={m} wave={wave} />{words ? <>{on && <p {...stylex.props(s.script)}>{words}</p>}<button type="button" onClick={() => setOn(!on)} {...stylex.props(s.link)}>{on ? t('Esconder transcrição') : t('Ler transcrição')}</button></> : null}</div>;
}
function SecretFileView({ f }: { f: SecretFile }) { const m = useSecretFile(f); return m === null ? <p {...stylex.props(s.text)}>{t('Não deu para abrir este ficheiro.')}</p> : !m ? <p {...stylex.props(s.text)}>{t('A abrir…')}</p> : m.kind === 'audio' ? <Voice m={m} text="" /> : m.kind === 'ficheiro' ? <div {...stylex.props(s.pad)}><FileRow m={m} /></div> : <div {...stylex.props(s.media)}><Gallery media={[m]} /></div>; }
/** A história de que se fala, em pequeno, ao lado das palavras. Sem imagem, o papel da cor dela. */
function StoryBit({ k }: { k: NonNullable<Message['story']> }) { const src = useMediaUrl(k.media?.id); return <i aria-hidden className={`b-historia ${stylex.props(PAPERS[k.tone] ?? PAPERS[0]).className ?? ''}`}>{src && (k.media!.kind === 'video' ? <video src={`${src}#t=0.1`} muted playsInline preload="metadata" /> : <img src={src} alt="" loading="lazy" style={k.media!.filter ? { filter: k.media!.filter } : undefined} />)}</i>; }
export function SecretBodyView({ body, odd }: { body: SecretBody | null | undefined; odd?: boolean }) { return body === undefined ? <p {...stylex.props(s.text)}>{t('A abrir…')}</p> : body === null ? <p {...stylex.props(s.note)} style={{ paddingBottom: 8 }}><Icon as={Lock} size={14} />{t('Cifrada para outro aparelho. Não se consegue abrir aqui.')}</p> : <>{odd && <span {...stylex.props(s.note)}><Icon as={TriangleAlert} size={14} />{t('Chave desconhecida: confirma o código')}</span>}{body.file && <SecretFileView f={body.file} />}{body.text && <p {...stylex.props(s.text)}><Rich text={body.text} inherit /></p>}</>; }

export const Bubble = memo(function Bubble({ m, chat, first, last, found, secret, acts, compact, seen, sel }: Props) {
  const [other, setOther] = useState<string>(), un = useUnsealed(m.kind === 'cifrada' ? secret : undefined, chat.id, m.kind === 'cifrada' ? m.text : ''), del = useDo('deleteMessage'), openChat = useOpenChat(), bind=useDo('bindSecretAttachment',{ok:'Acesso ao anexo restabelecido.'}), /** A reação vê-se logo; quando a conversa se atualiza, vale o que lá vier. */ [want, setWant] = useState<{ of: Message; kind?: string }>(), eager = want?.of === m ? want : undefined, reactions = eager ? comVontade(m.reactions, eager.kind) : m.reactions, my = reactions.find((r) => r.mine)?.kind, said = m.kind === 'cifrada' ? un.body?.text ?? '' : m.text;
  if (m.kind === 'sistema') return <p className="b-selo">{m.from.name} {t(m.text)}</p>;
  if (m.call) {
    const x = m.call, lost = x.state !== 'feita', again = () => call({ kind: 'chamada', chat: chat.id, video: x.video });
    return <div className="b-chamada" data-id={m.id} data-meu={m.mine || undefined} data-falhou={(lost && !m.mine) || undefined}><i><Icon as={lost ? PhoneMissed : x.video ? VideoIcon : Phone} size={20} /></i><span><strong>{lost ? x.state === 'recusada' ? t('Chamada recusada') : m.mine ? t('Ninguém atendeu') : t('Chamada perdida') : x.video ? t('Videochamada') : t('Chamada de voz')}</strong><small>{lost ? clock(m.at) : `${clock(m.at)}, ${span(x.secs)}`}</small></span>{chat.canWrite && <button type="button" aria-label={lost && !m.mine ? t('Ligar de volta') : undefined} onClick={again}>{t('Ligar')}</button>}</div>;
  }
  /** Leva a mensagem para a conversa a dois, com a citação já posta. */
  const aside = async () => { try { const { id } = await rpc('openChat', { who: m.from.id }); emPrivado.set({ chat: id, m, text: said || gistOf(m), grupo: chat.name }); await openChat({ chat: id }); } catch (e) { toast((e as Error).message); } };
  const react = (kind: string) => { const next = my !== kind ? { kind } : {}; if (next.kind) feel('toque'); setWant({ of: m, ...next }); rpc('reactMessage', { id: m.id, ...next }).then(() => touch('chats'), (e: Error) => { setWant(undefined); toast(e.message); }); }, live = m.status !== 'agendada', editable = m.mine && !m.deleted && !!said && (m.kind === 'texto' || m.kind === 'cifrada' || (m.kind === 'sondagem' && !m.poll?.closed)) && (Date.now() - m.at < 15 * 6e4 || !live);
  const drop = () => { del.mutate({ id: m.id, all: false }); toast(t('Apagada só para ti.'), { action: { label: t('Voltar atrás'), run: () => fire('manyMessages', { ids: [m.id], do: 'repor' }) } }); };
  /** Em foco, as três primeiras vão em botões grandes, lado a lado. */
  const menu = (big?: boolean): Items => m.deleted ? [{ label: t('Apagar para mim'), icon: Trash2, run: drop }] : [
    live && chat.canWrite && { label: t('Responder'), tile: !!big, icon: CornerUpLeft, run: () => acts.reply(m, said) }, !!said && { label: big ? t('Copiar') : t('Copiar texto'), tile: !!big, icon: Copy, run: () => void copy(said).then(() => toast(t('Copiado.'))) }, live && !chat.guard && m.kind !== 'cifrada' && m.kind !== 'local' && !m.place && !m.once && !m.game && !m.plan && { label: t('Reencaminhar'), tile: !!big, icon: Forward, run: () => acts.forward(m) },
    live && chat.isGroup && !m.mine && { label: t('Responder em privado'), note: t('Só {name} vê a resposta', { name: m.from.name.split(' ')[0]! }), icon: MessageCircleReply, run: () => void aside() },
    live && m.kind === 'sondagem' && m.poll && !m.poll.closed && (m.mine || (chat.isGroup && chat.admin)) && { label: t('Fechar a sondagem'), icon: ListChecks, run: async () => { if (await ask({ title: t('Fechar a sondagem agora?'), text: t('Ninguém vota mais, e o resultado fica escrito na conversa.'), yes: t('Fechar') })) fire('closeChatPoll', { id: m.id }); } },
    editable && { label: m.kind === 'sondagem' ? t('Editar a pergunta') : t('Editar'), icon: Pencil, run: () => acts.edit(m, said) }, live && { label: m.starred ? t('Tirar a estrela') : t('Marcar com estrela'), icon: Star, on: m.starred, run: () => fire('setMessage', { id: m.id, starred: !m.starred }) }, live && { label: t('Escolher várias'), icon: CircleCheck, run: () => acts.pick(m.id) },
    live && { label: t('Mais opções'), icon: Ellipsis, more: [
      (!chat.isGroup || chat.admin || chat.can.fixar) && { label: m.pinned ? t('Soltar') : t('Fixar na conversa'), icon: Pin, on: m.pinned, run: () => (m.pinned ? fire('setMessage', { id: m.id, pinned: false }) : void import('./msg-extras').then((k) => k.openPin(m.id))) }, !!said && !m.mine && m.kind !== 'cifrada' && { label: t('Traduzir'), icon: Languages, run: () => void translate(said).then(setOther, (e: Error) => toast(e.message)) },
      { label: t('Lembrete ou ligação'), icon: BellRing, run: () => void import('./msg-extras').then((k) => k.openMore(m, chat)) }, (m.mine || !!m.was) && { label: m.was ? t('Informação e versões antigas') : t('Informação'), icon: Info, run: () => openInfo(m, t(STATUS[m.status][0])) },
    ] },
    live && !m.mine && { label: t('Denunciar'), icon: Flag, run: () => openReport('mensagem', m.id, m.from, m.kind === 'cifrada' || !!m.once) }, live && !m.mine && { label: t('Afastar ou bloquear'), icon: Ban, run: () => void import('./care-extras').then(k => k.openKeepAway(m.from)) }, live && { label: t('Apagar para mim'), icon: Trash2, danger: true, run: drop },
    (m.mine || (chat.isGroup && chat.admin)) && { label: live ? t('Apagar para todos') : t('Cancelar o envio'), icon: Ban, danger: true, run: async () => { if (!live || await ask({ title: t('Apagar para todos?'), text: t('Deixa de se ver em todos os aparelhos.'), yes: t('Apagar'), danger: true })) del.mutate({ id: m.id, all: true }); } },
  ];
  /** A cor de quem disse o que se está a citar. */
  const said0 = m.reply && chat.people.find((p) => p.name === m.reply!.name || chat.nicks[p.id] === m.reply!.name), tom = `b-t${said0 ? said0.tone % 6 : !m.reply && !m.mine ? m.from.tone % 6 : 0}`;
  const glue = m.kind === 'autocolante' && !m.deleted && /\p{L}/u.test(m.text) ? colante(m.text) : undefined, hid = chat.request && !m.mine && m.media.length > 0, stuck = !m.deleted && !hid ? m.media[0] : undefined, solo = m.kind === 'recado' || (m.kind === 'autocolante' && m.media.length > 0);
  const pure = m.kind === 'texto' && !m.reply && !m.note && !m.forwarded && !m.media.length && onlyEmoji(m.text), bare = (m.kind === 'autocolante' || m.kind === 'recado' || m.kind === 'gif' || pure) && !m.deleted && !hid, look = m.mine ? m.kind === 'sondagem' || m.kind === 'publicacao' || m.game || m.plan || m.place ? s.calmMine : s.mine : undefined, looks = solo ? [] : m.media.filter((x) => x.kind === 'foto' || x.kind === 'video').map((x) => (chat.guard ? { ...x, guard: true } : x)), files = m.media.filter((x) => x.kind === 'ficheiro' || x.kind === 'audio');
  // Ao toque não há rato para mostrar as ações: mantém-se o dedo na mensagem e abre o menu, com as reações lá dentro.
  const few = compact || matchMedia('(pointer: coarse)').matches;
  const Status = STATUS[m.status], told = m.readBy.length ? t('Lida por {names}', { names: m.readBy.join(', ') }) : t(Status[0]), quick = !m.deleted && live && KINDS.map((k) => ({ label: t(REACTION[k][0]), icon: REACTION[k][1], on: my === k, run: () => react(k) })).concat({ label: t('Mais emojis'), icon: Plus, on: !!my && !(my in REACTION), run: () => openEmojis(react) }), tools = quick && <Menu label={t('Reagir')} items={[]} quick={quick} trigger={(open, x) => <button type="button" aria-label={t('Reagir')} aria-haspopup="menu" aria-expanded={x} onClick={open} {...stylex.props(s.tool)}><Icon as={SmilePlus} size={17} /></button>} />;
  // A hora vai dentro da bolha quando a mensagem acaba em texto; por baixo, quando acaba numa fotografia ou num cartão.
  const inside = !m.deleted && !bare && !other && m.kind !== 'cifrada' && !m.once && m.kind !== 'voz' && m.kind !== 'sondagem' && m.post === undefined && !!m.text;
  /** Só uma fotografia: a hora assenta em cima dela, num canto. */
  const over = !m.deleted && !bare && !m.once && !(chat.request && !m.mine) && looks.length > 0 && looks.every((x) => x.kind === 'foto') && !files.length && !m.text && m.kind !== 'cifrada' && !m.place && m.post === undefined;
  const facts = <>{m.starred && <Icon as={Star} size={12} filled style={!inside && !over && s.kept} />}{m.pinned && <Icon as={Pin} size={12} />}{m.edited && (m.was ? <button type="button" onClick={() => openInfo(m, t(Status[0]))} {...stylex.props(s.was)}>{t('editada')}</button> : <span>{t('editada')}</span>)}<time>{live ? clock(m.at) : t('Sai {when}', { when: new Date(m.at).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) })}</time>{!!m.until && live && <span data-dica={t('Desaparece daqui a {time}', { time: left(m.until) })} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}><Icon as={Clock} size={12} />{left(m.until)}</span>}</>;
  const step = m.mine && !m.deleted && <span role="img" aria-label={told} data-dica={told} {...stylex.props(!inside && !over && m.status === 'lida' && s.read)}><MsgState is={m.status} fresh={Date.now() - m.at < 4000} /></span>, faces = seen && <span role="img" aria-label={told} data-dica={told} {...stylex.props(s.seenBy)}><Faces who={chat.isGroup ? chat.people.filter((p) => m.readBy.includes(p.name)) : chat.people} size={24} />{chat.isGroup && chat.members > 2 && <small {...stylex.props(s.seenSay)}>{m.readBy.length >= chat.members - 1 ? t('Vista por toda a gente') : t('Vista por {n} de {m}', { n: m.readBy.length, m: chat.members - 1 })}</small>}</span>, under = !inside && !over && (last || !!seen || m.starred || m.pinned || m.edited || !!m.until || !live);
  const swipe = useMemo(() => swipeRight(() => acts.reply(m, said)), [m, said, acts]), canReply = live && chat.canWrite, tray = useRef<HTMLSpanElement>(null), ball = useRef<HTMLDivElement>(null);
  // Manter o dedo põe a mensagem em foco; com rato, o botão direito abre as mesmas opções ao lado dela. Sem rede para trazer o foco, fica o menu de sempre.
  const open = () => [...tray.current?.querySelectorAll('button') ?? []].at(-1)?.click(), focus = useRef(() => {}), press = useMemo(() => manter(() => focus.current(), open), []);
  focus.current = () => { const at = ball.current; if (!at || sel !== undefined) return; void import('./conversa/foco').then((k) => k.abrirFoco({ bolha: at, minha: m.mine, reagir: quick, menu: menu(true), secreta: chat.secret }), open); };
  return (
    <div data-id={m.id} {...(canReply && sel === undefined && swipe)} {...stylex.props(s.line, first && s.first, m.mine && s.mineLine)}>
      {sel !== undefined && <button type="button" aria-pressed={sel} aria-label={t('Escolher a mensagem de {name}: {text}', { name: m.mine ? t('ti') : m.from.name, text: said.slice(0, 60) || t('Mensagem') })} onClick={() => acts.pick(m.id)} {...stylex.props(s.choose, sel && s.chosen)} />}{sel !== undefined && <Icon as={sel ? CircleCheck : Circle} size={24} style={[s.tickBox, m.mine && s.tickMine, sel && s.read]} />}
      {canReply && <span aria-hidden {...stylex.props(s.hint)}><Icon as={CornerUpLeft} size={18} /></span>}
      {!m.mine && (chat.isGroup || !compact) && <span {...stylex.props(s.gutter, (under || !!faces || reactions.length > 0) && s.gutterUp)}>{last && <Go to={`/perfil/${m.from.handle}`} aria-label={m.from.name}><Avatar who={m.from} size={32} /></Go>}</span>}
      <div {...press} {...stylex.props(s.stack, m.mine && s.mineStack)}>
        <div ref={ball} onDoubleClick={() => { if (!m.deleted && !m.mine) react(chat.quick ?? 'gosto'); }} data-bolha data-minha={m.mine ? '' : undefined} {...skin(stylex.props(s.bubble, !bare && look, m.deleted && s.off), ['b-bolha', bare ? 'b-solta' : m.mine ? 'b-minha' : 'b-outra', look === s.mine && !bare && 'b-cheia', !first && 'b-segue', !last && 'b-continua', found && 'b-achada'])}>
          {chat.isGroup && !m.mine && first && !bare && <span className={`b-nome b-t${m.from.tone % 6}`}>{chat.nicks[m.from.id] ?? m.from.name}{chat.tags?.[m.from.id] && <small>{chat.tags[m.from.id]}</small>}</span>}
          {m.deleted ? <p {...stylex.props(s.text)}>{t('Mensagem apagada')}</p> : <>
            {m.forwarded && <span {...stylex.props(s.note)}><Icon as={Forward} size={14} />{m.far ? t('Reencaminhada muitas vezes') : t('Reencaminhada')}</span>}
            {m.reply && (m.reply.from ? <Go to={`${m.reply.from.group ? `/grupos/${m.reply.from.group}/canais` : '/mensagens'}/${m.reply.from.id}?em=${m.reply.id}`} className={`b-cita ${tom}`}><span {...stylex.props(s.quoteName)}>{t('{name}, em {group}', { name: m.reply.name, group: m.reply.from.name })}</span><span {...stylex.props(s.quoteText)}>{spoken(m.reply.text)}</span></Go> : <button type="button" onClick={() => acts.jump(m.reply!.id, m.id)} className={`b-cita ${tom}`}><span {...stylex.props(s.quoteName)}>{m.reply.name}</span><span {...stylex.props(s.quoteText)}>{spoken(m.reply.text)}</span></button>)}
            {m.note && <span className={`b-cita ${tom}`}><span {...stylex.props(s.quoteName)}>{t('Resposta a uma nota')}</span><span {...stylex.props(s.quoteText)}>{m.note}</span></span>}
            {m.story !== undefined && (m.story?.sent ? <button type="button" onClick={() => void import('./Stories').then((x) => x.openStoriesOf(m.from.id))} className={`b-cita ${tom}`} data-historia>{<StoryBit k={m.story} />}<span {...stylex.props(s.quoteName)}>{t('História')}</span><span {...stylex.props(s.quoteText)}>{m.story.text || t('Toca para ver')}</span></button> : <span className={`b-cita ${tom}`} data-historia={m.story ? '' : undefined}>{m.story && <StoryBit k={m.story} />}<span {...stylex.props(s.quoteName)}>{t('Resposta a uma história')}</span><span {...stylex.props(s.quoteText)}>{m.story?.text ?? t('Já não está cá')}</span></span>)}
            {m.kind === 'cifrada' ? <><SecretBodyView body={un.body} odd={un.odd}/>{m.mine&&!m.encryptedAttachmentLinked&&un.body?.file&&!m.deleted&&<Button variant="primary" small disabled={bind.isPending} onClick={()=>bind.mutate({message:m.id,file:un.body!.file!.id})}>Restabelecer acesso ao anexo</Button>}</> : m.once ? <Once m={m} /> : hid ? <><p {...stylex.props(s.open)}><Icon as={EyeOff} />{t('Tapado até aceitares o pedido')}</p>{m.text && m.kind !== 'voz' && <p {...stylex.props(s.text)}>{m.text}</p>}</> : <>
              {stuck && m.kind === 'recado' && <Recado m={stuck} de={m.mine ? t('ti') : m.from.name} />}{stuck && m.kind === 'autocolante' && <Colado m={stuck} de={m.mine ? t('ti') : m.from.name} />}
              {looks.length > 0 && <div data-fotos {...stylex.props(s.media)}><Gallery media={looks} />{over && <span className="b-sobre">{facts}{step}</span>}</div>}
              {m.kind === 'voz' && m.media[0] ? <Voice m={m.media[0]} text={m.text} /> : files.length > 0 && <div {...stylex.props(s.pad)}>{files.map((x) => (x.kind === 'audio' ? <Audio key={x.id} m={x} /> : <FileRow key={x.id} m={x} />))}</div>}
              {m.gif && <Gif gif={m.gif} />}{m.game && <GameBubble m={m} chat={chat.id} canPlay={chat.canWrite && !chat.request} />}{m.plan && <PlanBubble m={m} chat={chat.id} />}
              {m.place && <Place m={m} />}{m.kind==='local'&&!m.place&&!m.deleted&&<Text kind="muted">{t('A partilha de localização terminou.')}</Text>}
              {m.kind === 'sondagem' && m.poll ? <div {...stylex.props(s.pad)}><strong>{m.text}</strong><Poll id={m.id} poll={m.poll} /></div> : m.kind !== 'voz' && m.text && <p {...(glue ?? skin(stylex.props(s.text, bare && s.sticker), [inside && 'b-texto']))}><Rich text={m.text} inherit />{inside && <span className="b-hora">{facts}{step}</span>}</p>}
              {m.post !== undefined && <Shared post={m.post} />}
              {other && <p {...stylex.props(s.text)} style={{ paddingTop: 0, opacity: 0.85 }}>{other}</p>}
            </>}
          </>}
        </div>
        {reactions.length > 0 && <div {...stylex.props(s.reacts)}>{reactions.map((r) => <button key={r.kind} type="button" aria-pressed={r.mine} aria-label={`${r.kind in REACTION ? t(REACTION[r.kind as Reaction][0]) : r.kind}, ${r.n}`} onClick={() => react(r.kind)} {...skin(stylex.props(s.react, r.mine && s.reactOn), [r.mine && want?.kind === r.kind && 'b-reagiu'])}>{r.kind in REACTION ? <Icon as={REACTION[r.kind as Reaction][1]} size={18} /> : <span style={{ fontSize: 16, lineHeight: 1 }}>{r.kind}</span>}{r.n > 1 && r.n}</button>)}</div>}
        {(under || faces) && <span {...stylex.props(s.foot)}>{under && facts}{faces || (under && step)}</span>}
      </div>
      <span ref={tray} data-junto {...stylex.props(s.tools)}>{!few && canReply && <button type="button" aria-label={t('Responder')} data-dica={t('Responder')} onClick={() => acts.reply(m, said)} {...stylex.props(s.tool)}><Icon as={CornerUpLeft} size={17} /></button>}{!few && tools}<Menu label={t('Opções da mensagem')} items={() => menu()} quick={few && quick} size={17} /></span>
    </div>
  );
});
function Shared({ post }: { post: Message['post'] }): ReactNode { return !post ? <p {...stylex.props(s.text)}>{t('Esta publicação já não está cá.')}</p> : <div {...stylex.props(s.media)}>{post.media.length > 0 && <Gallery media={post.media.slice(0, 1)} />}<Go to={`/p/${post.id}`} style={s.pad}><Line gap={8}><Avatar who={post.author} size={24} /><strong>{post.author.name}</strong></Line>{post.text && <span {...stylex.props(s.quoteText)}>{post.text}</span>}</Go></div>; }
