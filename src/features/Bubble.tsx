import * as stylex from '@stylexjs/stylex';
import { Ban, Check, CheckCheck, Clock, Copy, CornerUpLeft, EyeOff, Flag, Forward, Info, Languages, Lock, MapPin, Pencil, Phone, PhoneMissed, Pin, SmilePlus, Star, Trash2, TriangleAlert, Video as VideoIcon } from 'lucide-react';
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Chat, MediaUse, Message } from '../../core/types';
import { fire, useDo } from '../api/queries';
import { useSecretFile, useUnsealed, type Secret, type SecretBody, type SecretFile } from '../lib/e2e';
import { followPlace, stopPlace } from '../lib/live-place';
import { captionFile, canListen } from '../lib/media';
import { KINDS, REACTION } from '../lib/reactions';
import { translate } from '../lib/translate';
import { clock, copy, span } from '../lib/util';
import { t } from '../lib/i18n';
import { bp, c } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Avatar, Button, Go, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Faces } from '../ui/Faces';
import { Line, Menu, Stack, Text, type Items } from '../ui/kit';
import { MapView } from '../ui/Map';
import { Audio, FileRow, Gallery } from '../ui/media';
import { hold, swipeRight } from '../ui/gesture';
import { useMediaUrl } from '../ui/media-url';
import { show } from '../ui/modal';
import { Rich } from '../ui/Rich';
import { toast } from '../ui/toast';
import { call } from './call-state';
import { GameBubble } from './Game';
import { PlanBubble } from './PlannedCalls';
import { Poll } from './PostCard';
import { openReport } from './Report';
import { Gif } from './Words';

const s = stylex.create({
  hint: { position: 'absolute', left: -44, top: '50%', display: 'grid', placeItems: 'center', width: 34, height: 34, marginTop: -17, borderRadius: '50%', backgroundColor: c.soft, color: c.link, opacity: 'var(--puxo, 0)', scale: 'calc(.5 + var(--puxo, 0) * .5)', pointerEvents: 'none' },
  line: { position: 'relative', touchAction: 'pan-y pinch-zoom', display: 'flex', alignItems: 'flex-end', gap: 8, marginTop: 2 }, first: { marginTop: 12 }, mineLine: { flexDirection: 'row-reverse' }, gutter: { width: 30, flexShrink: 0, marginBottom: 20 }, stack: { display: 'grid', justifyItems: 'start', maxWidth: 'min(78%, 520px)', userSelect: { default: null, '@media (pointer: coarse)': 'none' }, WebkitTouchCallout: 'none' }, mineStack: { justifyItems: 'end' }, who: { paddingInline: 13, fontSize: 12, fontWeight: 650, color: c.muted },
  bubble: { position: 'relative', overflow: 'hidden', maxWidth: '100%', borderRadius: 18, backgroundColor: c.hover, color: c.ink, fontSize: 15, lineHeight: 1.42, transitionProperty: 'box-shadow', transitionDuration: '300ms' }, theirs: { borderBottomLeftRadius: 5 }, mine: { backgroundColor: `var(--minha, ${c.solid})`, color: c.onSolid, borderBottomRightRadius: 5 }, calmMine: { backgroundColor: c.soft, color: c.ink, borderBottomRightRadius: 5 }, bare: { backgroundColor: 'transparent', color: c.ink, borderRadius: 0 }, found: { boxShadow: `0 0 0 3px ${c.link}` }, off: { color: c.muted, backgroundColor: c.inset, fontStyle: 'italic' },
  text: { paddingBlock: 9, paddingInline: 13, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }, sticker: { fontSize: 58, lineHeight: 1.1, paddingBlock: 4 }, phrase: { fontSize: 30, lineHeight: 1.1, fontWeight: 800, letterSpacing: '-.03em', paddingBlock: 6 }, media: { width: { default: 300, [bp.phone]: 250 }, maxWidth: '100%' }, pad: { padding: 12, width: { default: 300, [bp.phone]: 256 }, maxWidth: '100%', display: 'grid', gap: 8 },
  quote: { display: 'block', width: 'calc(100% - 16px)', margin: 8, marginBottom: 0, paddingBlock: 6, paddingInline: 10, borderRadius: 10, borderLeftWidth: 3, borderLeftStyle: 'solid', borderLeftColor: 'currentColor', backgroundColor: 'light-dark(#1f1b1c14, #ffffff1f)', fontSize: 13, textAlign: 'left' }, quoteName: { display: 'block', fontWeight: 700 }, quoteText: { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', opacity: 0.85 },
  note: { display: 'flex', alignItems: 'center', gap: 6, paddingInline: 13, paddingTop: 7, fontSize: 12, fontWeight: 600, opacity: 0.8 }, foot: { display: 'flex', alignItems: 'center', gap: 5, minHeight: 20, paddingInline: 6, color: c.muted, fontSize: 12 }, read: { color: c.link }, kept: { color: c.saved },
  reacts: { display: 'flex', gap: 4, marginTop: -6, zIndex: 1, paddingInline: 6 }, react: { display: 'inline-flex', alignItems: 'center', gap: 4, minHeight: 26, paddingInline: 8, borderRadius: 13, backgroundColor: c.paper, color: c.second, boxShadow: `0 0 0 1px ${c.edge}`, fontSize: 12, fontWeight: 650 }, reactOn: { color: c.like },
  tools: { display: 'flex', alignSelf: 'center', transitionProperty: 'opacity', transitionDuration: '120ms', opacity: { default: 0, ':focus-within': 1, ':has([aria-expanded=true])': 1 }, pointerEvents: { default: null, '@media (pointer: coarse)': 'none' }, width: { default: null, '@media (pointer: coarse)': 0 } }, tool: { display: 'grid', placeItems: 'center', width: 32, height: 32, borderRadius: '50%', color: c.muted, backgroundColor: { default: 'transparent', ':hover': c.hover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link },
  system: { alignSelf: 'center', textAlign: 'center', marginBlock: 8, paddingInline: 12, maxWidth: '80%', color: c.muted, fontSize: 13 }, open: { display: 'flex', alignItems: 'center', gap: 10, padding: 14, fontWeight: 650, color: 'inherit', textAlign: 'left' }, once: { maxWidth: '100%', maxHeight: '70dvh', marginInline: 'auto', borderRadius: 12 }, script: { fontSize: 13, opacity: 0.9, whiteSpace: 'pre-line' }, link: { fontWeight: 700, fontSize: 13, color: 'inherit', textDecorationLine: 'underline' },
});
export interface Acts { reply(m: Message, text?: string): void; edit(m: Message, text: string): void; forward(m: Message): void; jump(id: string): void }
interface Props { m: Message; chat: Chat; first: boolean; last: boolean; found: boolean; secret?: Secret | undefined; acts: Acts; compact?: boolean | undefined; /** É a última que a outra parte já leu: mostra-se a cara de quem leu. */ seen?: boolean }
const STATUS = { enviada: ['Enviada', Check], entregue: ['Entregue', CheckCheck], lida: ['Lida', CheckCheck], agendada: ['Agendada', Clock] } as const;

function Once({ m }: { m: Message }) {
  const open = useDo('openOnce', { done: (media) => show((close) => <Dialog title={t('Ver uma vez')} onClose={close}><Stack><OnceView m={media} /><Text kind="muted">{t('Quando fechares, desaparece. Quem recebe pode sempre fotografar o ecrã.')}</Text></Stack></Dialog>) });
  return <button type="button" disabled={m.once === 'aberta' || m.mine || open.isPending} onClick={() => open.mutate({ id: m.id })} {...stylex.props(s.open)}><Icon as={EyeOff} />{m.once === 'aberta' ? t('Já foi vista') : m.mine ? t('Para ver uma vez') : t('Abrir uma única vez')}</button>;
}
function OnceView({ m }: { m: MediaUse }) { const src = useMediaUrl(m.id); return !src ? null : m.kind === 'video' ? <video src={src} controls autoPlay playsInline {...stylex.props(s.once)} /> : <img src={src} alt="" {...stylex.props(s.once)} />; }
function Place({ m }: { m: Message }) {
  const p = m.place!, live = !!p.live && p.live > Date.now(), stop = useDo('movePlace');
  useEffect(() => { if (live && m.mine) followPlace(m.id, p.live!); }, [live, m.id]);
  return <div {...stylex.props(s.pad)}><MapView height="170px" key={`${p.lat},${p.lng}`} spots={[{ id: m.id, lat: p.lat, lng: p.lng, label: p.label ?? m.from.name, draw: <Avatar who={m.from} size={34} /> }]} /><Line gap={6}><Icon as={MapPin} size={16} /><strong>{p.label || (p.live ? t('Localização em tempo real') : t('Localização'))}</strong></Line>{!!p.live && <span {...stylex.props(s.script)}>{live ? t('Até às {time}', { time: clock(p.live) }) : t('A partilha terminou')}</span>}<a href={`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=17/${p.lat}/${p.lng}`} target="_blank" rel="noopener noreferrer" {...stylex.props(s.link)}>{t('Abrir no mapa')}</a>{live && m.mine && <Button small onClick={() => { stopPlace(m.id); stop.mutate({ id: m.id, lat: p.lat, lng: p.lng, stop: true }); }}>{t('Parar de partilhar')}</Button>}</div>;
}
function Voice({ m, text }: { m: MediaUse; text: string }) {
  const [on, setOn] = useState(false), [own, setOwn] = useState(''), [busy, setBusy] = useState(false), src = useMediaUrl(m.id), words = text || own;
  const read = async () => { setBusy(true); try { setOwn((await captionFile(src!, (l) => setOwn(l.map((x) => x.text).join(' ')))).map((x) => x.text).join(' ') || t('Não se percebeu nenhuma palavra.')); setOn(true); } catch (e) { toast((e as Error).message); } setBusy(false); };
  return <div {...stylex.props(s.pad)}><Audio m={m} />{words ? <>{on && <p {...stylex.props(s.script)}>{words}</p>}<button type="button" onClick={() => setOn(!on)} {...stylex.props(s.link)}>{on ? t('Esconder transcrição') : t('Ler transcrição')}</button></> : canListen() && src && <button type="button" disabled={busy} onClick={() => void read()} {...stylex.props(s.link)}>{busy ? t('A transcrever…') : t('Transcrever')}</button>}</div>;
}
function SecretFileView({ f }: { f: SecretFile }) { const m = useSecretFile(f); return m === null ? <p {...stylex.props(s.text)}>{t('Não foi possível abrir este ficheiro.')}</p> : !m ? <p {...stylex.props(s.text)}>{t('A decifrar…')}</p> : m.kind === 'audio' ? <Voice m={m} text="" /> : m.kind === 'ficheiro' ? <div {...stylex.props(s.pad)}><FileRow m={m} /></div> : <div {...stylex.props(s.media)}><Gallery media={[m]} /></div>; }
export function SecretBodyView({ body, odd }: { body: SecretBody | null | undefined; odd?: boolean }) { return body === undefined ? <p {...stylex.props(s.text)}>{t('A decifrar…')}</p> : body === null ? <p {...stylex.props(s.note)} style={{ paddingBottom: 8 }}><Icon as={Lock} size={14} />{t('Cifrada para outro aparelho. Não se consegue abrir aqui.')}</p> : <>{odd && <span {...stylex.props(s.note)}><Icon as={TriangleAlert} size={14} />{t('Chave desconhecida: confirma o código')}</span>}{body.file && <SecretFileView f={body.file} />}{body.text && <p {...stylex.props(s.text)}><Rich text={body.text} inherit /></p>}</>; }

export const Bubble = memo(function Bubble({ m, chat, first, last, found, secret, acts, compact, seen }: Props) {
  const [other, setOther] = useState<string>(), un = useUnsealed(m.kind === 'cifrada' ? secret : undefined, chat.id, m.kind === 'cifrada' ? m.text : ''), del = useDo('deleteMessage'), my = m.reactions.find((r) => r.mine)?.kind, said = m.kind === 'cifrada' ? un.body?.text ?? '' : m.text;
  if (m.kind === 'sistema') return <p {...stylex.props(s.system)}>{m.mine ? t('Tu') : m.from.name} {t(m.text)}</p>;
  if (m.call) { const x = m.call, lost = x.state !== 'feita'; return <div {...stylex.props(s.system)}><Line gap={8}><Icon as={lost ? PhoneMissed : x.video ? VideoIcon : Phone} size={16} /><span>{lost ? x.state === 'recusada' ? t('Chamada recusada') : m.mine ? t('Sem resposta') : t('Chamada perdida') : x.video ? t('Videochamada · {time}', { time: span(x.secs) }) : t('Chamada de voz · {time}', { time: span(x.secs) })} · {clock(m.at)}</span>{lost && chat.canWrite && <button type="button" onClick={() => call({ kind: 'chamada', chat: chat.id, video: x.video })} {...stylex.props(s.link)}>{t('Ligar')}</button>}</Line></div>; }
  const react = (kind: (typeof KINDS)[number]) => fire('reactMessage', { id: m.id, ...(my !== kind && { kind }) }), live = m.status !== 'agendada', editable = m.mine && !m.deleted && !!said && (m.kind === 'texto' || m.kind === 'cifrada') && (Date.now() - m.at < 15 * 6e4 || !live);
  const menu = (): Items => m.deleted ? [{ label: t('Apagar para mim'), icon: Trash2, run: () => del.mutate({ id: m.id, all: false }) }] : [
    live && chat.canWrite && { label: t('Responder'), icon: CornerUpLeft, run: () => acts.reply(m, said) }, live && m.kind !== 'cifrada' && !m.once && !m.game && !m.plan && { label: t('Reencaminhar'), icon: Forward, run: () => acts.forward(m) }, !!said && { label: t('Copiar texto'), icon: Copy, run: () => void copy(said).then(() => toast(t('Copiado.'))) },
    !!said && !m.mine && m.kind !== 'cifrada' && { label: t('Traduzir'), icon: Languages, run: () => void translate(said).then(setOther, (e: Error) => toast(e.message)) }, editable && { label: t('Editar'), icon: Pencil, run: () => acts.edit(m, said) }, live && { label: m.starred ? t('Tirar a estrela') : t('Marcar com estrela'), icon: Star, on: m.starred, run: () => fire('setMessage', { id: m.id, starred: !m.starred }) },
    live && (!chat.isGroup || chat.admin) && { label: m.pinned ? t('Desafixar') : t('Fixar na conversa'), icon: Pin, on: m.pinned, run: () => fire('setMessage', { id: m.id, pinned: !m.pinned }) }, m.mine && live && { label: t('Informação'), icon: Info, run: () => show((close) => <Dialog title={t('Informação da mensagem')} onClose={close}><Stack><Text>{t('Enviada às {time}', { time: clock(m.at) })}</Text><Text>{m.readBy.length ? t('Lida por {names}', { names: m.readBy.join(', ') }) : t(STATUS[m.status][0])}</Text></Stack></Dialog>) },
    !m.mine && m.kind !== 'cifrada' && { label: t('Denunciar'), icon: Flag, run: () => openReport('mensagem', m.id) }, live && { label: t('Apagar para mim'), icon: Trash2, danger: true, run: () => del.mutate({ id: m.id, all: false }) },
    (m.mine || (chat.isGroup && chat.admin)) && { label: live ? t('Apagar para todos') : t('Cancelar o envio'), icon: Ban, danger: true, run: async () => { if (!live || await ask({ title: t('Apagar para todos?'), text: t('Deixa de se ver em todos os aparelhos.'), yes: t('Apagar'), danger: true })) del.mutate({ id: m.id, all: true }); } },
  ];
  const bare = (m.kind === 'autocolante' || m.kind === 'gif') && !m.deleted, look = m.mine ? m.kind === 'sondagem' || m.kind === 'publicacao' || m.game || m.plan || m.media.some((x) => x.kind === 'audio' || x.kind === 'ficheiro') || m.place || un.body?.file ? s.calmMine : s.mine : s.theirs, looks = m.media.filter((x) => x.kind === 'foto' || x.kind === 'video'), files = m.media.filter((x) => x.kind === 'ficheiro' || x.kind === 'audio');
  // Ao toque não há rato para mostrar as ações: mantém-se o dedo na mensagem e abre o menu, com as reações lá dentro.
  const few = compact || matchMedia('(pointer: coarse)').matches;
  const Status = STATUS[m.status], told = m.readBy.length ? t('Lida por {names}', { names: m.readBy.join(', ') }) : t(Status[0]), quick = !m.deleted && live && KINDS.map((k) => ({ label: t(REACTION[k][0]), icon: REACTION[k][1], on: my === k, run: () => react(k) })), tools = quick && <Menu label={t('Reagir')} items={[]} quick={quick} trigger={(open, x) => <button type="button" aria-label={t('Reagir')} aria-haspopup="menu" aria-expanded={x} onClick={open} {...stylex.props(s.tool)}><Icon as={SmilePlus} size={17} /></button>} />;
  const swipe = useMemo(() => swipeRight(() => acts.reply(m, said)), [m, said, acts]), canReply = live && chat.canWrite, tray = useRef<HTMLSpanElement>(null), press = useMemo(() => hold(() => tray.current?.querySelector('button')?.click()), []);
  return (
    <div data-id={m.id} {...(canReply && swipe)} {...stylex.props(s.line, first && s.first, m.mine && s.mineLine)}>
      {canReply && <span aria-hidden {...stylex.props(s.hint)}><Icon as={CornerUpLeft} size={18} /></span>}
      {!m.mine && (chat.isGroup || !compact) && <span {...stylex.props(s.gutter)}>{last && <Go to={`/perfil/${m.from.handle}`} aria-label={m.from.name}><Avatar who={m.from} size={30} /></Go>}</span>}
      <div {...press} {...stylex.props(s.stack, m.mine && s.mineStack)}>
        {chat.isGroup && !m.mine && first && <span {...stylex.props(s.who)}>{chat.nicks[m.from.id] ?? m.from.name}</span>}
        <div onDoubleClick={() => { if (!m.deleted && !m.mine) react('gosto'); }} {...stylex.props(s.bubble, look, bare && s.bare, m.deleted && s.off, found && s.found)}>
          {m.deleted ? <p {...stylex.props(s.text)}>{t('Mensagem apagada')}</p> : <>
            {m.forwarded && <span {...stylex.props(s.note)}><Icon as={Forward} size={14} />{t('Reencaminhada')}</span>}
            {m.reply && <button type="button" onClick={() => acts.jump(m.reply!.id)} {...stylex.props(s.quote)}><span {...stylex.props(s.quoteName)}>{m.reply.name}</span><span {...stylex.props(s.quoteText)}>{t(m.reply.text)}</span></button>}
            {m.note && <span {...stylex.props(s.quote)}><span {...stylex.props(s.quoteName)}>{t('Resposta a uma nota')}</span><span {...stylex.props(s.quoteText)}>{m.note}</span></span>}
            {m.story !== undefined && (m.story?.sent ? <button type="button" onClick={() => void import('./Stories').then((x) => x.openStoriesOf(m.from.id))} {...stylex.props(s.quote)}><span {...stylex.props(s.quoteName)}>{t('História')}</span><span {...stylex.props(s.quoteText)}>{m.story.text || t('Toca para ver')}</span></button> : <span {...stylex.props(s.quote)}><span {...stylex.props(s.quoteName)}>{t('Resposta a uma história')}</span><span {...stylex.props(s.quoteText)}>{m.story?.text ?? t('Já não está disponível')}</span></span>)}
            {m.kind === 'cifrada' ? <SecretBodyView body={un.body} odd={un.odd} /> : m.once ? <Once m={m} /> : <>
              {looks.length > 0 && <div {...stylex.props(s.media)}><Gallery media={looks} /></div>}
              {m.kind === 'voz' && m.media[0] ? <Voice m={m.media[0]} text={m.text} /> : files.length > 0 && <div {...stylex.props(s.pad)}>{files.map((x) => (x.kind === 'audio' ? <Audio key={x.id} m={x} /> : <FileRow key={x.id} m={x} />))}</div>}
              {m.gif && <Gif gif={m.gif} />}{m.game && <GameBubble m={m} chat={chat.id} canPlay={chat.canWrite && !chat.request} />}{m.plan && <PlanBubble m={m} chat={chat.id} />}
              {m.place && <Place m={m} />}
              {m.kind === 'sondagem' && m.poll ? <div {...stylex.props(s.pad)}><strong>{m.text}</strong><Poll id={m.id} poll={m.poll} /></div> : m.kind !== 'voz' && m.text && <p {...stylex.props(s.text, bare && (/\p{L}/u.test(m.text) ? s.phrase : s.sticker))}><Rich text={m.text} inherit /></p>}
              {m.post !== undefined && <Shared post={m.post} />}
              {other && <p {...stylex.props(s.text)} style={{ paddingTop: 0, opacity: 0.85 }}>{other}</p>}
            </>}
          </>}
        </div>
        {m.reactions.length > 0 && <div {...stylex.props(s.reacts)}>{m.reactions.map((r) => <button key={r.kind} type="button" aria-pressed={r.mine} aria-label={`${t(REACTION[r.kind][0])}, ${r.n}`} onClick={() => react(r.kind)} {...stylex.props(s.react, r.mine && s.reactOn)}><Icon as={REACTION[r.kind][1]} size={14} filled={r.mine && r.kind === 'gosto'} />{r.n > 1 && r.n}</button>)}</div>}
        {(last || seen || m.starred || m.pinned || m.edited || !!m.until || !live) && <span {...stylex.props(s.foot)}>{m.starred && <Icon as={Star} size={12} filled style={s.kept} />}{m.pinned && <Icon as={Pin} size={12} />}{m.edited && <span>{t('editada')}</span>}<time>{live ? clock(m.at) : t('Sai {when}', { when: new Date(m.at).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) })}</time>{!!m.until && <span title={t('Mensagem temporária')}><Icon as={Clock} size={12} /></span>}{m.mine && !m.deleted && <span role="img" aria-label={told} title={told} {...stylex.props(m.status === 'lida' && s.read)}>{seen ? <Faces who={chat.isGroup ? chat.people.filter((p) => m.readBy.includes(p.name)) : chat.people} size={18} max={5} /> : <Icon as={Status[1]} size={15} />}</span>}</span>}
      </div>
      <span ref={tray} data-junto {...stylex.props(s.tools)}>{!few && tools}<Menu label={t('Opções da mensagem')} items={menu} quick={few && quick} size={17} /></span>
    </div>
  );
});
function Shared({ post }: { post: Message['post'] }): ReactNode { return !post ? <p {...stylex.props(s.text)}>{t('Esta publicação já não está disponível.')}</p> : <div {...stylex.props(s.media)}>{post.media.length > 0 && <Gallery media={post.media.slice(0, 1)} />}<Go to={`/p/${post.id}`} style={s.pad}><Line gap={8}><Avatar who={post.author} size={26} /><strong>{post.author.name}</strong></Line>{post.text && <span {...stylex.props(s.quoteText)}>{post.text}</span>}</Go></div>; }
