import * as stylex from '@stylexjs/stylex';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Plus, SendHorizontal, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { q, useMe, useSend } from '../api/queries';
import { createStory, markStorySeen, sendMessage } from '../api/server';
import type { Reel } from '../api/types';
import { ago, calm, firstName } from '../lib/util';
import { bp, c, font } from '../theme/tokens.stylex';
import { Avatar, Button, Icon, IconButton, inputStyle, PAPERS, Swatches } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { toast } from '../ui/toast';

const fill = stylex.keyframes({ from: { transform: 'scaleX(0)' }, to: { transform: 'scaleX(1)' } });
const s = stylex.create({
  row: { display: 'flex', gap: 10, marginTop: 18, marginInline: { default: -40, [bp.phone]: -16 }, paddingInline: { default: 40, [bp.phone]: 16 }, paddingBlock: 3, overflowX: 'auto', scrollbarWidth: 'none', scrollSnapType: 'x proximity' },
  item: {
    position: 'relative', flexShrink: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10, width: { default: 176, [bp.phone]: 148 }, height: { default: 128, [bp.phone]: 132 }, padding: 14, borderRadius: 14, scrollSnapAlign: 'start', scrollMarginInline: 40,
    overflow: 'hidden', transitionProperty: 'scale', transitionDuration: '150ms', scale: { default: null, ':active': 0.98 },
    outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: '#ffffff', outlineOffset: 2,
  },
  // Por ver: anel azul à volta do avatar. Já vista: a cor recua.
  ring: { borderRadius: '50%', outlineWidth: 2, outlineStyle: 'solid', outlineColor: '#7f9dff', outlineOffset: 2, marginInline: 3 },
  card: { backgroundColor: { default: c.deck2, ':hover': c.deck3 }, color: '#ffffff', boxShadow: `inset 0 0 0 1px ${c.deck3}` },
  seen: { color: c.muted },
  create: { backgroundColor: { default: c.deck2, ':hover': c.deck3 }, color: '#ffffff', boxShadow: `inset 0 0 0 1px ${c.deck3}` },
  plus: { display: 'grid', placeItems: 'center', width: 36, height: 36, borderRadius: 10, backgroundColor: c.solid, color: c.onSolid },
  text: { fontFamily: font.big, fontSize: 14, fontWeight: 700, lineHeight: 1.3, letterSpacing: '-.015em', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical' },
  by: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 },
  bone: { backgroundColor: c.deck2 },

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
  prev: { justifySelf: 'end' }, next: { justifySelf: 'start' },
  hiddenSide: { visibility: 'hidden' },
  reply: { display: 'flex', gap: 8, zIndex: 2 },
  replyInput: { borderRadius: 23, backgroundColor: 'transparent', color: 'inherit', borderColor: 'color-mix(in srgb, currentColor 55%, transparent)', '::placeholder': { color: 'inherit', opacity: 0.85 } },
  sr: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' },

  form: { display: 'grid', gap: 18 },
  canvas: { width: '100%', minHeight: 260, padding: 24, borderWidth: 0, borderRadius: 16, resize: 'none', fontFamily: font.big, fontWeight: 800, fontSize: 30, lineHeight: 1.2, letterSpacing: '-.035em', outlineStyle: 'none', boxShadow: { default: 'none', ':focus-visible': `0 0 0 3px ${c.field}` }, '::placeholder': { color: 'inherit', opacity: 0.75 } },
  foot: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
});

/** Faixa de histórias na moldura. O cartão mostra já o texto; a cor que a pessoa escolheu vê-se ao abrir. */
export function Stories() {
  const { data: reels } = useQuery(q.reels);
  const [open, setOpen] = useState<number | null>(null), [creating, setCreating] = useState(false);
  return (
    <>
      <div role="group" aria-label="Histórias" {...stylex.props(s.row)}>
        <button type="button" onClick={() => setCreating(true)} {...stylex.props(s.item, s.create)}>
          <span {...stylex.props(s.plus)}><Icon as={Plus} size={20} /></span><span {...stylex.props(s.by)}>Criar história</span>
        </button>
        {!reels && Array.from({ length: 5 }, (_, i) => <span key={i} {...stylex.props(s.item, s.bone)} />)}
        {reels?.map((r, i) => {
          const next = r.stories.find((x) => !x.seen) ?? r.stories.at(-1)!;
          return (
            <button key={r.author.id} type="button" aria-label={`História de ${r.author.name}${r.seen ? ', já vista' : ', por ver'}`} onClick={() => setOpen(i)} {...stylex.props(s.item, s.card, r.seen && s.seen)}>
              <span {...stylex.props(s.text)}>{next.text}</span>
              <span {...stylex.props(s.by)}><span {...stylex.props(!r.seen && s.ring)}><Avatar who={r.author} size={26} /></span>{r.author.friendship === 'eu' ? 'A tua' : firstName(r.author.name)}</span>
            </button>
          );
        })}
      </div>
      {open !== null && reels && <Viewer reels={reels} start={open} onClose={() => setOpen(null)} />}
      {creating && <Create onClose={() => setCreating(false)} />}
    </>
  );
}

function Viewer({ reels: live, start, onClose }: { reels: Reel[]; start: number; onClose: () => void }) {
  // A ordem muda quando uma história fica vista; durante a visita mantém-se a que estava.
  const [reels] = useState(live);
  const [at, setAt] = useState(() => ({ r: start, i: Math.max(0, reels[start]!.stories.findIndex((x) => !x.seen)) }));
  const [paused, setPaused] = useState(false), [text, setText] = useState('');
  const ref = useRef<HTMLDialogElement>(null), client = useQueryClient(), id = useId();
  const reel = reels[at.r]!, story = reel.stories[at.i]!, mine = reel.author.friendship === 'eu';
  const reply = useSend((t: string) => sendMessage(reel.author.id, { text: `Sobre a tua história “${story.text}”: ${t}` }), 'chats');

  useEffect(() => { ref.current?.showModal(); }, []);
  useEffect(() => { void markStorySeen(story.id).catch(() => {}); }, [story.id]);
  const close = () => { void client.invalidateQueries({ queryKey: ['reels'] }); onClose(); };
  const go = (d: 1 | -1) => {
    const i = at.i + d;
    if (reel.stories[i]) return setAt({ r: at.r, i });
    const other = reels[at.r + d];
    if (other) return setAt({ r: at.r + d, i: d > 0 ? 0 : other.stories.length - 1 });
    if (d > 0) ref.current?.close();
  };
  const first = at.r === 0 && at.i === 0;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim()) reply.mutate(text.trim(), { onSuccess: () => { setText(''); setPaused(false); toast(`Resposta enviada a ${firstName(reel.author.name)}.`); } });
  };
  return (
    <dialog ref={ref} aria-label={`História de ${reel.author.name}`} onClose={close} {...stylex.props(s.viewer)}
      onKeyDown={(e) => { if ((e.target as HTMLElement).tagName === 'INPUT') return; if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); }}>
      <div {...stylex.props(s.stage)}>
        <IconButton label="História anterior" icon={ChevronLeft} style={[s.side, s.prev, first && s.hiddenSide]} onClick={() => go(-1)} />
        <div {...stylex.props(s.panel, PAPERS[story.tone])}>
          <div {...stylex.props(s.bars)}>
            {reel.stories.map((x, i) => (
              <span key={x.id} {...stylex.props(s.bar)}>
                <span key={i === at.i ? `${x.id}-on` : x.id} onAnimationEnd={() => go(1)} {...stylex.props(s.barFill, i > at.i && s.empty, i === at.i && !calm() && [s.barRun, paused && s.paused])} />
              </span>
            ))}
          </div>
          <div {...stylex.props(s.top)}>
            <Avatar who={reel.author} size={40} /><span {...stylex.props(s.name)}>{mine ? 'A tua história' : reel.author.name}<span {...stylex.props(s.when)}>{ago(story.at)}</span></span>
            <IconButton label="Fechar" icon={X} style={s.plain} onClick={() => ref.current?.close()} />
          </div>
          <p aria-live="polite" {...stylex.props(s.words)}>{story.text}</p>
          <button type="button" tabIndex={-1} aria-hidden onClick={() => go(-1)} {...stylex.props(s.tap, s.tapLeft)} />
          <button type="button" tabIndex={-1} aria-hidden onClick={() => go(1)} {...stylex.props(s.tap, s.tapRight)} />
          {!mine && (
            <form onSubmit={submit} {...stylex.props(s.reply)}>
              <label htmlFor={id} {...stylex.props(s.sr)}>Responder a {reel.author.name}</label>
              <input id={id} value={text} maxLength={300} autoComplete="off" placeholder={`Responder a ${firstName(reel.author.name)}`} onFocus={() => setPaused(true)} onBlur={() => !text && setPaused(false)} onChange={(e) => setText(e.target.value)} {...stylex.props(inputStyle, s.replyInput)} />
              {text.trim() && <IconButton label="Enviar resposta" icon={SendHorizontal} type="submit" disabled={reply.isPending} style={s.plain} />}
            </form>
          )}
        </div>
        <IconButton label="História seguinte" icon={ChevronRight} style={[s.side, s.next]} onClick={() => go(1)} />
      </div>
    </dialog>
  );
}

function Create({ onClose }: { onClose: () => void }) {
  const me = useMe(), id = useId();
  const [text, setText] = useState(''), [tone, setTone] = useState(0);
  const send = useSend(() => createStory(text, tone), 'reels');
  const submit = (e: FormEvent) => { e.preventDefault(); send.mutate(undefined, { onSuccess: () => { onClose(); toast('História publicada. Fica visível durante 24 horas.'); } }); };
  return (
    <Dialog title="Criar história" onClose={onClose}>
      <form onSubmit={submit} {...stylex.props(s.form)}>
        <label htmlFor={id} {...stylex.props(s.sr)}>Texto da história</label>
        <textarea id={id} autoFocus maxLength={140} value={text} onChange={(e) => setText(e.target.value)} placeholder={`Escreve, ${firstName(me.name)}`} {...stylex.props(s.canvas, PAPERS[tone])} />
        <div {...stylex.props(s.foot)}>
          <Swatches label="Fundo" value={tone} onChange={setTone} />
          <Button type="submit" variant="primary" disabled={!text.trim() || send.isPending}>Publicar história</Button>
        </div>
      </form>
    </Dialog>
  );
}
