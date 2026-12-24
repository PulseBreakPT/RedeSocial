import * as stylex from '@stylexjs/stylex';
import { BarChart3, ChevronLeft, ChevronRight, Clapperboard, Eye, Flag, Hash, ImagePlus, Link2, MapPin, MessageCircleQuestion, Music, PenLine, Plus, SendHorizontal, SmilePlus, Star, Timer, Trash2, Volume2, VolumeX, VolumeX as Mute, X } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import type { MediaUse, Reel, StickerKind, Story } from '../../core/types';
import { rpc, type In } from '../api/backend';
import { fire, touch, useDo, useGet, useGetIf, useMe } from '../api/queries';
import { setMuted, TRACKS, useMuted, useTrack } from '../lib/audio';
import { t } from '../lib/i18n';
import { canRecord, pick, send, use } from '../lib/media';
import { KINDS, REACTION } from '../lib/reactions';
import { ago, calm, firstName, plural, toLocal } from '../lib/util';
import { bp, c, font } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Avatar, Button, Field, Icon, IconButton, inputStyle, PAPERS, Swatches } from '../ui/controls';
import { floor, floorOf } from '../ui/floor';
import { Dialog } from '../ui/Dialog';
import { CheckRow, Chips, Line, Menu, Progress, Range, Row, Stack, Switch, Text, Wrong } from '../ui/kit';
import { Photo, Still, Video } from '../ui/media';
import { show } from '../ui/modal';
import { Rich } from '../ui/Rich';
import { tiltRail } from '../ui/gesture';
import { toast } from '../ui/toast';
import { MusicPick } from './Composer';
import { editMedia } from './MediaEditor';
import { openRecorder } from './Recorder';
import { openReport } from './Report';

const fill = stylex.keyframes({ from: { transform: 'scaleX(0)' }, to: { transform: 'scaleX(1)' } });
const s = stylex.create({
  row: { display: 'flex', gap: 10, marginTop: 18, marginInline: { default: -40, [bp.phone]: -16 }, paddingInline: { default: 40, [bp.phone]: 16 }, paddingBlock: 3, overflowX: 'auto', scrollbarWidth: 'none', scrollSnapType: 'x proximity', maskImage: { default: null, '@media (min-width: 1500px)': 'linear-gradient(to right, #000 calc(100% - 36px), transparent)' } },
  item: {
    position: 'relative', flexShrink: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10, width: { default: 148, [bp.phone]: 122 }, height: { default: 196, [bp.phone]: 172 }, padding: { default: 14, [bp.phone]: 12 }, borderRadius: 20, scrollSnapAlign: 'start', scrollMarginInline: 40,
    overflow: 'hidden', transitionProperty: 'scale', transitionDuration: '150ms', scale: { default: null, ':active': 0.98 },
    outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: '#ffffff', outlineOffset: 2,
  },
  // Cada história é um bilhete no tom que a pessoa escolheu, com a luz a bater de cima. Já vista, apaga-se para a cor da moldura.
  card: { textAlign: 'left', backgroundImage: 'linear-gradient(#2f292b73, #1f1b1ca6)', boxShadow: 'inset 0 0 0 1px #ffffff14', translate: { default: '0 0', ':hover': '0 -4px' }, transitionProperty: 'translate', transitionDuration: '220ms' },
  seen: { backgroundColor: c.deck2, backgroundImage: 'none', color: c.muted },
  create: { backgroundColor: { default: c.deck2, ':hover': c.deck3 }, color: '#ffffff', boxShadow: `inset 0 0 0 1px ${c.deck3}` },
  plus: { position: 'absolute', right: -6, bottom: -4, display: 'grid', placeItems: 'center', width: 24, height: 24, borderRadius: '50%', borderWidth: 2, borderStyle: 'solid', borderColor: c.deck2, backgroundColor: c.solid, color: c.onSolid },
  text: { fontFamily: font.big, fontSize: { default: 17, [bp.phone]: 15 }, fontWeight: 700, lineHeight: 1.22, letterSpacing: '-.03em', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical' }, base: { display: 'grid', gap: 8, width: '100%' },
  by: { fontSize: 12.5, fontWeight: 700, lineHeight: 1.3 }, ago: { fontWeight: 500, opacity: 0.78 },
  // Aro azul: há novidade desta pessoa. Depois de vista, o aro apaga-se.
  ring: { flexShrink: 0, width: 'fit-content', padding: 2, borderRadius: '50%', borderWidth: 2.5, borderStyle: 'solid', borderColor: '#5c84ff' }, ringOff: { borderColor: c.deck3 }, me: { position: 'relative', width: 'fit-content' },
  close: { display: 'inline', verticalAlign: '-1px', marginLeft: 5 }, bone: { backgroundColor: c.deck2 },

  viewer: { width: '100vw', height: '100dvh', maxWidth: 'none', maxHeight: 'none', margin: 0, padding: 0, borderWidth: 0, backgroundColor: '#131112', color: '#ffffff' },
  stage: { height: '100%', display: 'grid', gridTemplateColumns: { default: '1fr minmax(0, 440px) 1fr', [bp.phone]: 'minmax(0, 1fr)' }, alignItems: 'center', justifyItems: 'center', gap: 16, padding: { default: 24, [bp.phone]: 0 } },
  panel: { width: '100%', height: { default: 'min(780px, 100%)', [bp.phone]: '100%' }, display: 'flex', flexDirection: 'column', borderRadius: { default: 22, [bp.phone]: 0 }, padding: 18, paddingBottom: 'max(18px, env(safe-area-inset-bottom))', position: 'relative' },
  bars: { display: 'flex', gap: 4 },
  bar: { flexGrow: 1, height: 3, borderRadius: 3, overflow: 'hidden', backgroundColor: 'color-mix(in srgb, currentColor 28%, transparent)' },
  barFill: { display: 'block', height: '100%', backgroundColor: 'currentColor', transformOrigin: 'left' },
  barRun: { animationName: fill, animationDuration: '6s', animationTimingFunction: 'linear', animationFillMode: 'both' },
  paused: { animationPlayState: 'paused' },
  empty: { transform: 'scaleX(0)' },
  top: { display: 'flex', alignItems: 'center', gap: 10, paddingTop: 14, zIndex: 2 },
  name: { flexGrow: 1, fontWeight: 700, lineHeight: 1.3 },
  when: { display: 'block', fontSize: 13, fontWeight: 400, opacity: 0.85 },
  plain: { color: 'inherit', backgroundColor: { default: 'transparent', ':hover': 'color-mix(in srgb, currentColor 14%, transparent)' } },
  words: { flexGrow: 1, display: 'grid', alignContent: 'center', fontFamily: font.big, fontWeight: 800, fontSize: { default: 40, [bp.phone]: 34 }, lineHeight: 1.15, letterSpacing: '-.04em', textWrap: 'balance' },
  tap: { position: 'absolute', top: 84, bottom: 84, width: '38%', display: { default: 'none', [bp.phone]: 'block' } },
  tapLeft: { left: 0 }, tapRight: { right: 0 },
  side: { width: 52, height: 52, borderRadius: '50%', backgroundColor: { default: '#2f292b', ':hover': '#473f42' }, color: '#ffffff', display: { default: 'grid', [bp.phone]: 'none' } },
  hiddenSide: { visibility: 'hidden' }, wing: { display: { default: 'flex', [bp.phone]: 'none' }, alignItems: 'center', gap: 28, width: '100%' }, wingLeft: { justifyContent: 'flex-end' },
  near: { display: { default: 'grid', [bp.compact]: 'none' }, alignContent: 'center', justifyItems: 'center', gap: 6, width: 'min(230px, 100%)', aspectRatio: '9/15', padding: 18, borderRadius: 18, fontSize: 15, fontWeight: 700, textAlign: 'center', opacity: { default: 0.7, ':hover': 1 }, transitionProperty: 'opacity, scale', transitionDuration: '200ms', scale: { default: null, ':hover': 1.02 }, outlineWidth: { default: 0, ':focus-visible': 3 }, outlineStyle: 'solid', outlineColor: '#ffffff', outlineOffset: 3 }, nearAgo: { display: 'block', fontSize: 13, fontWeight: 400 },
  reply: { display: 'flex', gap: 8, zIndex: 2 },
  replyInput: { borderRadius: 23, backgroundColor: 'transparent', color: 'inherit', borderColor: 'color-mix(in srgb, currentColor 55%, transparent)', '::placeholder': { color: 'inherit', opacity: 0.85 } },
  sr: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' },

  photo: { position: 'absolute', inset: 0, width: '100%', height: '100%', borderRadius: 'inherit', overflow: 'hidden' }, shade: { position: 'absolute', inset: 0, borderRadius: 'inherit', backgroundImage: 'linear-gradient(#1311129c, transparent 22%, transparent 62%, #131112c4)' }, white: { color: '#ffffff' }, over: { position: 'relative', zIndex: 2 }, overWords: { alignContent: 'end', fontSize: { default: 26, [bp.phone]: 24 }, paddingBottom: 18, zIndex: 1, position: 'relative' },
  stickers: { position: 'absolute', insetInline: 18, zIndex: 3, display: 'grid', justifyItems: 'center' }, stickerAt: (y: string) => ({ top: y }), sticker: { width: 'min(290px, 100%)', padding: 14, borderRadius: 16, backgroundColor: '#ffffff', color: '#1f1b1c', display: 'grid', gap: 9, fontSize: 15, lineHeight: 1.35, boxShadow: '0 6px 24px #13111240', textAlign: 'center' }, chip: { width: 'auto', paddingBlock: 9, paddingInline: 16, fontWeight: 700 }, emoji: { width: 'auto', padding: 0, backgroundColor: 'transparent', boxShadow: 'none', fontSize: 72, lineHeight: 1 },
  pick: { position: 'relative', overflow: 'hidden', minHeight: 40, borderRadius: 10, backgroundColor: { default: '#edeef0', ':hover': '#e0e1e4' }, fontWeight: 650, fontSize: 14, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: '#2450d3' }, picked: { boxShadow: 'inset 0 0 0 2px #2450d3' }, fillPick: (w: string) => ({ position: 'absolute', insetBlock: 0, left: 0, width: w, backgroundColor: '#d3defd' }), rel: { position: 'relative' }, answer: { minHeight: 40, width: '100%', borderRadius: 10, borderWidth: 0, backgroundColor: '#edeef0', color: '#1f1b1c', paddingInline: 12, fontSize: 14, textAlign: 'center' }, count: { fontFamily: font.big, fontWeight: 800, fontSize: 28 },
  hearts: { display: 'flex', justifyContent: 'center', gap: 4, zIndex: 2, paddingBottom: 6 }, given: { backgroundColor: { default: 'color-mix(in srgb, currentColor 24%, transparent)', ':hover': 'color-mix(in srgb, currentColor 30%, transparent)' } }, viewers: { alignSelf: 'center', zIndex: 2, color: 'inherit', fontWeight: 650, fontSize: 15, minHeight: 44, display: 'inline-flex', alignItems: 'center', gap: 8 },
  preview: { position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', width: 'min(300px, 100%)', aspectRatio: '9/16', maxHeight: '52dvh', marginInline: 'auto', borderRadius: 18, padding: 18 }, thumbText: { position: 'relative', color: '#ffffff', textShadow: '0 1px 8px #131112' }, thumb: { position: 'absolute', inset: 0 }, thumbShade: { position: 'absolute', inset: 0, backgroundColor: '#13111273' },
  form: { display: 'grid', gap: 18 },
  canvasSmall: { minHeight: 84, fontSize: 20, padding: 16 }, fieldGrow: { flexGrow: 1 },
  canvas: { width: '100%', minHeight: 260, padding: 24, borderWidth: 0, borderRadius: 16, resize: 'none', fontFamily: font.big, fontWeight: 800, fontSize: 30, lineHeight: 1.2, letterSpacing: '-.035em', outlineStyle: 'none', boxShadow: { default: 'none', ':focus-visible': `0 0 0 3px ${c.field}` }, '::placeholder': { color: 'inherit', opacity: 0.75 } },
  foot: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
});

/** Faixa de histórias na moldura. O cartão mostra já o texto; a cor que a pessoa escolheu vê-se ao abrir. */
export function Stories() {
  const me = useMe(), { data: reels } = useGet('getReels');
  return (
    <div ref={tiltRail} role="group" aria-label={t('Histórias')} {...stylex.props(s.row)}>
      <button type="button" onClick={() => openStoryMaker()} {...stylex.props(s.item, s.create)}><span {...stylex.props(s.me)}><Avatar who={me} size={46} /><span {...stylex.props(s.plus)}><Icon as={Plus} size={14} /></span></span><span {...stylex.props(s.text)}>{t('Criar história')}</span></button>
      {!reels && Array.from({ length: 5 }, (_, i) => <span key={i} {...stylex.props(s.item, s.bone)} />)}
      {reels?.map((r, i) => {
        const next = r.stories.find((x) => !x.seen) ?? r.stories.at(-1)!;
        return (
          <button key={r.author.id} type="button" aria-label={r.seen ? t('História de {name}, já vista', { name: r.author.name }) : t('História de {name}, por ver', { name: r.author.name })} onClick={() => openReels(reels, i)} data-mar={next.media ? undefined : 'capa'} style={next.media ? undefined : { ...floor(floorOf(r.author), 0.9), '--mar': 0.07 } as CSSProperties} {...stylex.props(s.item, PAPERS[next.tone] ?? PAPERS[0], s.card, r.seen && s.seen)}>
            {next.media && !next.once && <span {...stylex.props(s.thumb)}>{next.media.kind === 'video' ? <Still m={next.media} /> : <Photo id={next.media.id} filter={next.media.filter} />}<span {...stylex.props(s.thumbShade)} /></span>}
            <span {...stylex.props(s.ring, r.seen && s.ringOff, !!next.media && s.thumbText)}><Avatar who={r.author} size={38} /></span>
            <span {...stylex.props(s.base, !!next.media && s.thumbText)}><span {...stylex.props(s.text)}>{next.once ? t('Para ver uma vez') : next.text || next.stickers[0]?.text}</span><span {...stylex.props(s.by)}>{r.author.friendship === 'eu' ? t('A tua') : firstName(r.author.name)}{r.close && <Icon as={Star} size={12} filled style={s.close} />} <span {...stylex.props(s.ago)}>{ago(next.at)}</span></span></span>
          </button>
        );
      })}
    </div>
  );
}
export const openReels = (reels: Reel[], start = 0) => show((close) => <Viewer reels={reels} start={start} onClose={close} />);
export const openStoryMaker = (o: { link?: string } = {}) => show((close) => <Maker {...o} onClose={close} />);
/** Abre as histórias de uma pessoa, a partir do avatar dela. */
export const openStoriesOf = (id: string) => void rpc('getReels').then((l) => { const i = l.findIndex((r) => r.author.id === id); if (i >= 0) openReels(l, i); });

const left = (at: number) => { const m = Math.max(0, Math.round((at - Date.now()) / 60_000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60); return d ? t('{d} d {h} h', { d, h }) : h ? t('{h} h {n} min', { h, n: m % 60 }) : t('{n} min', { n: m }); };
type Shown = Story['stickers'][number];
function Sticker({ k, story, mine, onBusy }: { k: Shown; story: Story; mine: boolean; onBusy: (on: boolean) => void }) {
  const go = useDo('answerSticker'), [text, setText] = useState(''), [sent, setSent] = useState(k.mine), total = Object.values(k.tally ?? {}).reduce((a, b) => a + b, 0), give = (answer: string) => { setSent(answer); go.mutate({ id: story.id, sticker: k.id, answer }); };
  const wrap = (inner: ReactNode, chip?: boolean) => <div {...stylex.props(s.sticker, chip && s.chip)}>{inner}</div>;
  if (k.kind === 'emoji') return <div {...stylex.props(s.sticker, s.emoji)}>{k.text}</div>;
  if (k.kind === 'link') return wrap(<a href={k.url} target="_blank" rel="noopener noreferrer nofollow" style={{ textDecoration: 'underline' }}>{k.text || k.url?.replace(/^https?:\/\/(www\.)?/, '').slice(0, 40)}</a>, true);
  if (k.kind === 'mencao') return wrap(<Rich text={k.text.startsWith('@') ? k.text : `@${k.text}`} inherit />, true);
  if (k.kind === 'local') return wrap(<span><MapPin size={15} style={{ display: 'inline', verticalAlign: '-2px' }} /> {k.text}</span>, true);
  if (k.kind === 'contagem') return wrap(<><strong>{k.text}</strong><span {...stylex.props(s.count)}>{(k.at ?? 0) > Date.now() ? left(k.at!) : t('É agora')}</span></>);
  if (k.kind === 'sondagem') return wrap(<><strong>{k.text}</strong>{k.options?.map((o) => { const shown = !!sent || mine, n = (k.tally?.[o] ?? 0) + (sent === o && k.mine !== o ? 1 : 0), all = Math.max(1, total + (sent && !k.mine ? 1 : 0)), pct = `${Math.round((n / all) * 100)}%`; return <button key={o} type="button" disabled={mine} aria-pressed={sent === o} onClick={() => give(o)} {...stylex.props(s.pick, sent === o && s.picked)}>{shown && <span {...stylex.props(s.fillPick(pct))} />}<span {...stylex.props(s.rel)}>{o}{shown && ` · ${pct}`}</span></button>; })}</>);
  return wrap(<><strong>{k.text}</strong>{mine ? <span>{plural(total, 'resposta', 'respostas')}</span> : sent ? <span>{t('Respondeste: {text}', { text: sent })}</span> : <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) { give(text.trim()); onBusy(false); } }}><input aria-label={t('A tua resposta')} placeholder={t('A tua resposta')} value={text} maxLength={200} onFocus={() => onBusy(true)} onBlur={() => onBusy(false)} onChange={(e) => setText(e.target.value)} {...stylex.props(s.answer)} /></form>}</>);
}
const Stickers = ({ story, mine, onBusy }: { story: Story; mine: boolean; onBusy: (on: boolean) => void }) => story.stickers.map((k) => <div key={k.id} {...stylex.props(s.stickers, s.stickerAt(`${14 + k.y * 58}%`))}><Sticker k={k} story={story} mine={mine} onBusy={onBusy} /></div>);

function Viewer({ reels: live, start, onClose }: { reels: Reel[]; start: number; onClose: () => void }) {
  // A ordem muda quando uma história fica vista; durante a visita mantém-se a que estava.
  const [reels] = useState(live), [at, setAt] = useState(() => ({ r: start, i: Math.max(0, reels[start]!.stories.findIndex((x) => !x.seen)) })), [paused, setPaused] = useState(false), [text, setText] = useState(''), [gave, setGave] = useState<Record<string, string | undefined>>({}), muted = useMuted();
  const ref = useRef<HTMLDialogElement>(null), id = useId(), reel = reels[at.r]!, story = reel.stories[at.i]!, mine = reel.author.friendship === 'eu', m = story.media, secs = m?.kind === 'video' ? Math.min(60, Math.max(3, (m.to ?? m.dur ?? 6) - (m.from ?? 0))) : story.stickers.length ? 9 : 6, hold = useRef(0);
  const reply = useDo('sendMessage', { also: ['chats'] }), del = useDo('deleteStory', { ok: t('História apagada.') }), bond = useDo('setLink', { also: ['reels'] }), tellViews = useGetIf(mine, 'getStoryViews', { id: story.id });
  useTrack(story.music, !paused);
  useEffect(() => { ref.current?.showModal(); }, []);
  useEffect(() => { void rpc('viewStory', { id: story.id }).catch(() => {}); setText(''); }, [story.id]);
  const close = () => { touch('reels'); onClose(); };
  const go = useCallback((d: 1 | -1) => { const i = at.i + d; if (reel.stories[i]) return setAt({ r: at.r, i }); const other = reels[at.r + d]; if (other) return setAt({ r: at.r + d, i: d > 0 ? Math.max(0, other.stories.findIndex((x) => !x.seen)) : other.stories.length - 1 }); if (d > 0) ref.current?.close(); }, [at, reel, reels]);
  const near = (d: 1 | -1) => { const r = reels[at.r + d], i = Math.max(0, r?.stories.findIndex((x) => !x.seen) ?? 0), x = r?.stories[i]; return r && x && <button type="button" aria-label={t('História de {name}', { name: r.author.name })} onClick={() => setAt({ r: at.r + d, i })} {...stylex.props(s.near, PAPERS[x.tone])}><span {...stylex.props(s.ring, r.seen && s.ringOff)}><Avatar who={r.author} size={60} /></span><span>{firstName(r.author.name)}<span {...stylex.props(s.ago, s.nearAgo)}>{ago(x.at)}</span></span></button>; };
  const first = at.r === 0 && at.i === 0, given = story.id in gave ? gave[story.id] : story.mine, sound = !!story.music || m?.kind === 'video';
  const submit = async (e: FormEvent) => { e.preventDefault(); const words = text.trim(); if (!words) return; try { const { id: chat } = await rpc('openChat', { who: reel.author.id }); await reply.mutateAsync({ chat, text: words, story: story.id }); setText(''); setPaused(false); toast(t('Resposta enviada a {name}.', { name: firstName(reel.author.name) })); } catch { /* o aviso já apareceu */ } };
  // Um toque curto avança; manter o dedo pousado pára a história.
  const tap = (d: 1 | -1) => ({ onPointerDown: () => { hold.current = Date.now(); setPaused(true); }, onPointerUp: () => { setPaused(false); if (Date.now() - hold.current < 300) go(d); }, onPointerCancel: () => setPaused(false) });
  return createPortal(
    <dialog ref={ref} aria-label={t('História de {name}', { name: reel.author.name })} onClose={(e) => { if (e.target === e.currentTarget) close(); }} {...stylex.props(s.viewer)}
      onKeyDown={(e) => { if ((e.target as HTMLElement).tagName === 'INPUT') return; if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); if (e.key === ' ' && e.target === e.currentTarget) { e.preventDefault(); setPaused((p) => !p); } }}>
      <div {...stylex.props(s.stage)}>
        <div {...stylex.props(s.wing, s.wingLeft)}>{near(-1)}<IconButton label={t('História anterior')} icon={ChevronLeft} style={[s.side, first && s.hiddenSide]} onClick={() => go(-1)} /></div>
        <div data-mar={m ? undefined : 'capa'} style={m ? undefined : floor(floorOf(reel.author), 2)} {...stylex.props(s.panel, PAPERS[story.tone], !!m && s.white)}>
          {m && <div {...stylex.props(s.photo)}>{m.kind === 'video' ? <Video key={story.id} m={m} auto ratio={false} style={s.photo} /> : <Photo id={m.id} alt={m.alt} filter={m.filter} lazy={false} />}<span {...stylex.props(s.shade)} /></div>}
          <div {...stylex.props(s.bars, s.over)}>
            {reel.stories.map((x, i) => <span key={x.id} {...stylex.props(s.bar)}><span key={i === at.i ? `${x.id}-on` : x.id} onAnimationEnd={() => go(1)} style={i === at.i ? { animationDuration: `${secs}s` } : undefined} {...stylex.props(s.barFill, i > at.i && s.empty, i === at.i && !calm() && [s.barRun, paused && s.paused])} /></span>)}
          </div>
          <div {...stylex.props(s.top, s.over)}>
            <Avatar who={reel.author} size={40} /><span {...stylex.props(s.name)}>{mine ? t('A tua história') : reel.author.name}<span {...stylex.props(s.when)}>{ago(story.at)}{story.audience === 'proximos' && ` · ${t('amigos próximos')}`}{story.ai && ` · ${t('feito com IA')}`}{story.music && ` · ${t(TRACKS[story.music]?.name ?? '')}`}</span></span>
            {sound && <IconButton label={muted ? t('Ligar o som') : t('Desligar o som')} icon={muted ? VolumeX : Volume2} style={s.plain} onClick={() => setMuted(!muted)} />}
            <Menu label={t('Opções da história')} style={s.plain} items={() => mine ? [{ label: t('Juntar aos destaques'), icon: Star, run: () => { setPaused(true); show((end) => <Highlights story={story.id} onClose={() => { end(); setPaused(false); }} />); } }, { label: t('Apagar'), icon: Trash2, danger: true, run: async () => { setPaused(true); if (await ask({ title: t('Apagar esta história?'), yes: t('Apagar'), danger: true })) { del.mutate({ id: story.id }); ref.current?.close(); } else setPaused(false); } }] : [{ label: t('Silenciar {name}', { name: firstName(reel.author.name) }), icon: Mute, run: () => { bond.mutate({ who: reel.author.id, kind: 'silencia', on: true }); toast(t('Silenciado. Podes desfazer nas definições.')); go(1); } }, { label: t('Denunciar'), icon: Flag, danger: true, run: () => { setPaused(true); openReport('historia', story.id); } }]} />
            <IconButton label={t('Fechar')} icon={X} style={s.plain} onClick={() => ref.current?.close()} />
          </div>
          <p aria-live="polite" {...stylex.props(s.words, !!m && s.overWords)}>{story.text}</p>
          <Stickers story={story} mine={mine} onBusy={setPaused} />
          <button type="button" tabIndex={-1} aria-hidden {...tap(-1)} {...stylex.props(s.tap, s.tapLeft)} /><button type="button" tabIndex={-1} aria-hidden {...tap(1)} {...stylex.props(s.tap, s.tapRight)} />
          {mine ? <button type="button" onClick={() => { setPaused(true); show((end) => <Views id={story.id} onClose={() => { end(); setPaused(false); }} />); }} {...stylex.props(s.viewers)}><Icon as={Eye} />{plural(tellViews.data?.length ?? story.views ?? 0, 'pessoa viu', 'pessoas viram')}</button> : (
            <>
              <div role="group" aria-label={t('Reagir')} {...stylex.props(s.hearts)}>{KINDS.map((k) => <IconButton key={k} label={t(REACTION[k][0])} icon={REACTION[k][1]} aria-pressed={given === k} filled={given === k && k === 'gosto'} style={[s.plain, given === k && s.given]} onClick={() => { const next = given === k ? undefined : k; setGave({ ...gave, [story.id]: next }); fire('reactStory', { id: story.id, ...(next && { kind: next }) }); }} />)}</div>
              <form onSubmit={submit} {...stylex.props(s.reply)}><label htmlFor={id} {...stylex.props(s.sr)}>{t('Responder a {name}', { name: reel.author.name })}</label><input id={id} value={text} maxLength={300} autoComplete="off" placeholder={t('Responder a {name}', { name: firstName(reel.author.name) })} onFocus={() => setPaused(true)} onBlur={() => !text && setPaused(false)} onChange={(e) => setText(e.target.value)} {...stylex.props(inputStyle, s.replyInput)} />{text.trim() && <IconButton label={t('Enviar resposta')} icon={SendHorizontal} type="submit" disabled={reply.isPending} style={s.plain} />}</form>
            </>
          )}
        </div>
        <div {...stylex.props(s.wing)}><IconButton label={t('História seguinte')} icon={ChevronRight} style={s.side} onClick={() => go(1)} />{near(1)}</div>
      </div>
    </dialog>, document.body);
}
function Views({ id, onClose }: { id: string; onClose: () => void }) { const { data } = useGet('getStoryViews', { id }); return <Dialog title={t('Quem viu')} onClose={onClose}>{data?.length ? <ul>{data.map((v) => <Row key={v.person.id} flat to={`/perfil/${v.person.handle}`} lead={<Avatar who={v.person} size={42} />} title={v.person.name} sub={[ago(v.at), v.reaction && t(REACTION[v.reaction][0]), ...v.answers.map((a) => `${a.q}: ${a.a}`)].filter(Boolean).join(' · ')} />)}</ul> : <Text>{t('Ainda ninguém viu. Dura 24 horas.')}</Text>}</Dialog>; }

/** Destaques: histórias que ficam no perfil depois das 24 horas. */
export function Highlights({ story, edit, onClose }: { story?: string; edit?: { id: string; name: string }; onClose: () => void }) {
  const me = useMe(), { data: profile } = useGet('getProfile', { who: me.id }), { data: archive } = useGet('getStoryArchive'), { data: old } = useGetIf(edit, 'getHighlight', { id: edit?.id ?? '' }), [ids, setIds] = useState<string[] | undefined>(story ? [story] : undefined), [name, setName] = useState(edit?.name ?? ''), save = useDo('saveHighlight', { ok: t('Destaque guardado no teu perfil.'), done: onClose }), del = useDo('deleteHighlight', { ok: t('Destaque apagado.'), done: onClose }), list = ids ?? old?.stories.map((x) => x.id) ?? [];
  const join = async (h: { id: string; name: string }) => { const now = await rpc('getHighlight', { id: h.id }); save.mutate({ id: h.id, name: h.name, stories: [...new Set([...now.stories.map((x) => x.id), story!])] }); };
  return (
    <Dialog title={edit ? t('Editar destaque') : story ? t('Juntar aos destaques') : t('Novo destaque')} onClose={onClose} foot={<>{edit && <Button variant="danger" onClick={() => del.mutate({ id: edit.id })}>{t('Apagar')}</Button>}<Button variant="primary" disabled={!name.trim() || !list.length || save.isPending} onClick={() => save.mutate({ ...(edit && { id: edit.id }), name: name.trim(), stories: list })}>{t('Guardar')}</Button></>}>
      <Stack>
        {story && !!profile?.highlights.length && <Stack gap={8}><Text kind="strong">{t('Juntar a um que já tens')}</Text><Line gap={8} wrap>{profile.highlights.map((h) => <Button key={h.id} small onClick={() => void join(h)}>{h.name}</Button>)}</Line></Stack>}
        <Field label={t('Nome do destaque')} value={name} maxLength={30} onChange={(e) => setName(e.target.value)} />
        {!story && <Stack gap={2}>{archive?.map((x) => <CheckRow key={x.id} checked={list.includes(x.id)} onChange={(on) => setIds(on ? [...list, x.id] : list.filter((k) => k !== x.id))} label={x.text || x.stickers[0]?.text || (x.media ? t('Fotografia ou vídeo') : '')} hint={ago(x.at)} />)}{archive && !archive.length && <Text kind="muted">{t('Ainda não publicaste histórias.')}</Text>}</Stack>}
      </Stack>
    </Dialog>
  );
}
export const openHighlight = (id: string) => void rpc('getHighlight', { id }).then((h) => (h.stories.length ? openReels([{ author: h.author, stories: h.stories.map((x) => ({ ...x, seen: false })), seen: true, close: false }]) : toast(t('Este destaque ficou vazio.'))), (e: Error) => toast(e.message));

type NewSticker = In<'addStory'>['stickers'][number] & { key: number };
const KIND: Record<StickerKind, [string, typeof MapPin, string]> = { sondagem: ['Sondagem', BarChart3, 'Pergunta'], pergunta: ['Caixa de perguntas', MessageCircleQuestion, 'Pergunta'], contagem: ['Contagem decrescente', Timer, 'O que vai acontecer'], link: ['Ligação', Link2, 'Texto da ligação'], mencao: ['Mencionar', Hash, 'Nome de utilizador'], local: ['Local', MapPin, 'Onde estás'], emoji: ['Emoji', SmilePlus, 'Emoji'] };
function Maker({ link, onClose }: { link?: string; onClose: () => void }) {
  const me = useMe(), id = useId(), [text, setText] = useState(''), [tone, setTone] = useState(0), [media, setMedia] = useState<MediaUse>(), [part, setPart] = useState<number>(), [stickers, setStickers] = useState<NewSticker[]>(link ? [{ key: 0, kind: 'link', text: t('Ver publicação'), url: link, y: 0.62 }] : []), [music, setMusic] = useState(''), [audience, setAudience] = useState<'publico' | 'amigos' | 'proximos'>(me.settings.privado ? 'amigos' : 'publico'), [once, setOnce] = useState(false), [ai, setAi] = useState(false), [error, setError] = useState('');
  const go = useDo('addStory', { quiet: true, done: () => { onClose(); toast(t('História publicada. Fica visível durante 24 horas.')); } });
  const add = async (f?: File, captions?: MediaUse['captions']) => { if (!f) return; setPart(0); try { const up = await send(f, { onProgress: setPart }); if (up.ai) setAi(true); setMedia({ ...use(up), ...(captions?.length && { captions }) }); } catch (e) { toast((e as Error).message); } setPart(undefined); };
  const put = (key: number, x: Partial<NewSticker>) => setStickers((l) => l.map((k) => (k.key === key ? { ...k, ...x } : k))), bad = stickers.some((k) => !k.text.trim() || (k.kind === 'sondagem' && (k.options?.filter((o) => o.trim()).length ?? 0) < 2) || (k.kind === 'link' && !/^https?:\/\//.test(k.url ?? '')) || (k.kind === 'contagem' && !k.at));
  const submit = (e: FormEvent) => { e.preventDefault(); setError(''); go.mutate({ text: text.trim(), tone, audience, ...(media && { media }), ...(music && { music }), ...(once && { once }), ...(ai && { ai }), stickers: stickers.map(({ key: _k, options, ...k }) => ({ ...k, text: k.text.trim(), ...(options && { options: options.map((o) => o.trim()).filter(Boolean) }) })) }, { onError: (x) => setError(x.message) }); };
  const preview: Story = { id: 'nova', at: Date.now(), until: 0, text, tone, stickers: stickers.map((k) => ({ ...k, id: String(k.key), text: k.text || '…' })), seen: false, audience, once, ai };
  return (
    <Dialog title={t('Criar história')} wide onClose={onClose}>
      <form onSubmit={submit} {...stylex.props(s.form)}>
        <label htmlFor={id} {...stylex.props(s.sr)}>{t('Texto da história')}</label>
        {media || stickers.length ? <div {...stylex.props(s.preview, PAPERS[tone], !!media && s.white)}>{media && <div {...stylex.props(s.photo)}>{media.kind === 'video' ? <Video m={media} ratio={false} style={s.photo} /> : <Photo id={media.id} filter={media.filter} lazy={false} />}<span {...stylex.props(s.shade)} /></div>}<p {...stylex.props(s.words, s.overWords)}>{text}</p><Stickers story={preview} mine={false} onBusy={() => {}} /></div> : null}
        <textarea id={id} autoFocus maxLength={280} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('Escreve, {name}', { name: firstName(me.name) })} {...stylex.props(s.canvas, (!!media || stickers.length > 0) && s.canvasSmall, PAPERS[tone])} />
        {part !== undefined && <Progress value={part} label={t('A enviar')} />}
        <Line gap={8} wrap>
          {media ? <><Button small icon={PenLine} onClick={() => editMedia(media, setMedia)}>{t('Editar')}</Button><Button small icon={X} onClick={() => setMedia(undefined)}>{t('Retirar')}</Button></> : <><Button small icon={ImagePlus} disabled={part !== undefined} onClick={() => void pick('image/*,video/*').then((f) => add(f[0]))}>{t('Foto ou vídeo')}</Button>{canRecord() && <Button small icon={Clapperboard} onClick={() => openRecorder('video', (f, k) => void add(f, k))}>{t('Gravar')}</Button>}</>}
          <Menu label={t('Juntar autocolante')} items={(Object.keys(KIND) as StickerKind[]).map((k) => ({ label: t(KIND[k][0]), icon: KIND[k][1], run: () => setStickers((l) => [...l, { key: Date.now(), kind: k, text: k === 'emoji' ? '🎉' : '', y: Math.min(0.9, 0.3 + l.length * 0.2), ...(k === 'sondagem' && { options: ['', ''] }) }]) }))} trigger={(open, on) => <Button small icon={SmilePlus} aria-expanded={on} disabled={stickers.length > 4} onClick={open}>{t('Autocolante')}</Button>} />
          <Button small icon={Music} aria-pressed={!!music} onClick={() => setMusic(music ? '' : 'manha')}>{music ? t(TRACKS[music]!.name) : t('Música')}</Button>
        </Line>
        {stickers.map((k) => <Stack key={k.key} gap={8}><Line gap={8} end><Field label={t(KIND[k.kind][2])} value={k.text} maxLength={k.kind === 'emoji' ? 8 : 120} style={s.fieldGrow} onChange={(e) => put(k.key, { text: e.target.value })} /><IconButton label={t('Retirar autocolante')} icon={Trash2} onClick={() => setStickers((l) => l.filter((x) => x !== k))} /></Line>
          {k.options && <Line gap={8}>{k.options.map((o, i) => <Field key={i} label={t('Opção {n}', { n: i + 1 })} value={o} maxLength={30} style={s.fieldGrow} onChange={(e) => put(k.key, { options: k.options!.map((x, n) => (n === i ? e.target.value : x)) })} />)}</Line>}
          {k.kind === 'link' && <Field label={t('Endereço')} type="url" placeholder="https://" value={k.url ?? ''} onChange={(e) => put(k.key, { url: e.target.value })} />}{k.kind === 'contagem' && <Field label={t('Quando')} type="datetime-local" min={toLocal(Date.now())} onChange={(e) => put(k.key, { at: new Date(e.target.value).getTime() })} />}
          <Range label={t('Altura do autocolante')} min={0} max={1} step={0.01} value={k.y} onChange={(e) => put(k.key, { y: Number(e.target.value) })} /></Stack>)}
        {music && <MusicPick value={music} onChange={setMusic} />}
        <Chips label={t('Quem pode ver')} value={audience} onChange={setAudience} options={[['publico', t('Todos')], ['amigos', t('Amigos')], ['proximos', t('Amigos próximos'), Star]]} />
        <div><Switch label={t('Ver só uma vez')} hint={t('Depois de vista, desaparece para essa pessoa')} checked={once} onChange={setOnce} /><Switch label={t('Feito com IA')} checked={ai} onChange={setAi} /></div>
        <Wrong>{error && t(error)}</Wrong>
        <div {...stylex.props(s.foot)}><Swatches label={t('Fundo')} value={tone} onChange={setTone} /><Button type="submit" variant="primary" disabled={(!text.trim() && !media && !stickers.length) || bad || part !== undefined || go.isPending}>{t('Publicar história')}</Button></div>
      </form>
    </Dialog>
  );
}
