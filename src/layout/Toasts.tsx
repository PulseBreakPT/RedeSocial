// Avisos curtos em pilha, o mais novo à frente.
import * as stylex from '@stylexjs/stylex';
import { useEffect, useRef, useState } from 'react';
import { t } from '../lib/i18n';
import { night } from '../theme/themes';
import { bp, c, ease } from '../theme/tokens.stylex';
import { Go } from '../ui/controls';
import { clearToast, type Note } from '../ui/toast';

const grow = stylex.keyframes({ from: { opacity: 0, gridTemplateRows: '0fr' } });
const empty = stylex.keyframes({ to: { strokeDashoffset: 1 } });
const s = stylex.create({
  count: { position: 'relative', flexShrink: 0, color: c.link }, secs: { position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 700 }, drain: { strokeDasharray: 1, transformOrigin: 'center', rotate: '-90deg', animationName: empty, animationTimingFunction: 'linear', animationFillMode: 'both' }, lasts: (animationDuration: string) => ({ animationDuration }),
  toastAct: { display: 'flex', alignItems: 'center', flexShrink: 0, minHeight: 32, fontWeight: 700, color: c.link, textDecorationLine: { default: 'none', ':hover': 'underline' } },
  stack: { position: 'fixed', zIndex: 70, inset: 'auto', margin: 0, padding: 0, borderWidth: 0, overflow: 'visible', backgroundColor: 'transparent', left: '50%', bottom: { default: 28, [bp.compact]: 'calc(96px + env(safe-area-inset-bottom))' }, transform: 'translate(-50%, 0)', width: 'max-content', maxWidth: 'min(480px, calc(100vw - 32px))', pointerEvents: 'none' },
  slot: { display: 'grid', justifyItems: 'center', gridTemplateRows: '1fr', animationName: grow, animationDuration: '300ms', animationTimingFunction: ease.spring }, clip: { minHeight: 0, paddingTop: 8 },
  toast: { display: 'flex', alignItems: 'center', gap: 12, paddingBlock: 12, paddingInline: 20, borderRadius: 16, borderWidth: 1, borderStyle: 'solid', borderColor: c.deck3, backgroundColor: c.deck, color: '#ffffff', fontSize: 14, fontWeight: 500, boxShadow: c.float, pointerEvents: 'auto' },
});

/** Quanto falta para já não se poder anular: um anel que se esvazia e os segundos. */
function Countdown({ ms }: { ms: number }) {
  const [left, setLeft] = useState(Math.round(ms / 1000)); useEffect(() => { const k = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000); return () => clearInterval(k); }, []);
  return <span aria-hidden {...stylex.props(s.count)}><svg width={28} height={28} viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth={2.5}><circle cx={14} cy={14} r={12} pathLength={1} {...stylex.props(s.drain, s.lasts(`${ms}ms`))} /></svg><span {...stylex.props(s.secs)}>{left}</span></span>;
}
function Toast({ note }: { note: Note }) {
  return <div {...stylex.props(s.slot)}><div {...stylex.props(s.clip)}><div {...stylex.props(night, s.toast)}><span>{note.text}</span>{note.action && <Countdown ms={note.ms} />}{note.to && <Go to={note.to} onClick={() => clearToast(note.key)} style={s.toastAct}>{t('Abrir')}</Go>}{note.action && <button type="button" onClick={() => { note.action!.run(); clearToast(note.key); }} {...stylex.props(s.toastAct)}>{note.action.label}</button>}</div></div></div>;
}
/** Vai para a camada de topo, para se ver também por cima de uma caixa de diálogo aberta. Cada aviso novo abre espaço em baixo e empurra os outros. */
export function Toasts({ notes }: { notes: Note[] }) {
  const ref = useRef<HTMLDivElement>(null), last = notes.at(-1)?.key;
  useEffect(() => { const el = ref.current; if (last === undefined || !el?.showPopover) return; if (el.matches(':popover-open')) el.hidePopover(); el.showPopover(); }, [last]);
  return notes.length > 0 && <div ref={ref} popover="manual" data-avisos {...stylex.props(s.stack)}>{notes.map((n) => <Toast key={n.key} note={n} />)}</div>;
}
