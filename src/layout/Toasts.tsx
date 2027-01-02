// Avisos curtos em pilha, o mais novo à frente.
import * as stylex from '@stylexjs/stylex';
import { Bell, Bookmark, CalendarCheck, CalendarDays, Check, Clock, Copy, Info, MessageCircle, Send, Trash2, TriangleAlert, UserRound, UsersRound, X, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { INK } from '../features/ink';
import { t } from '../lib/i18n';
import { deckTheme } from '../theme/themes';
import { bp, c } from '../theme/tokens.stylex';
import { Avatar, Go, Icon, IconButton } from '../ui/controls';
import { tomDoAviso, type Tom } from '../ui/aviso-tom';
import { daBarra, doSino, pinga } from '../ui/gota';
import { still } from '../ui/motion';
import { clearToast, type Note } from '../ui/toast';
import './alerts.css';

const empty = stylex.keyframes({ to: { strokeDashoffset: 1 } });
const s = stylex.create({
  count: { position: 'relative', flexShrink: 0, color: c.link }, secs: { position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 700 }, drain: { strokeDasharray: 1, transformOrigin: 'center', rotate: '-90deg', animationName: empty, animationTimingFunction: 'linear', animationFillMode: 'both' }, lasts: (animationDuration: string) => ({ animationDuration }),
  toastAct: { display: 'flex', alignItems: 'center', flexShrink: 0, minHeight: 40, paddingInline: 16, borderRadius: 99, fontWeight: 700, color: c.onAct, backgroundColor: { default: c.act, ':hover': c.actHover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2, transitionProperty: 'background-color', transitionDuration: '240ms' }, says: { flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere' },
  stack: { position: 'fixed', zIndex: 70, inset: 'auto', margin: 0, padding: 0, borderWidth: 0, overflow: 'visible', backgroundColor: 'transparent', left: '50%', bottom: { default: 28, [bp.compact]: 'calc(96px + env(safe-area-inset-bottom))' }, transform: 'translate(-50%, 0)', width: { default: 'max-content', [bp.phone]: 'calc(100vw - 24px)' }, maxWidth: { default: 'min(520px, calc(100vw - 32px))', [bp.phone]: 'none' }, pointerEvents: 'none' },
  slot: { display: 'grid', justifyItems: 'center', paddingTop: 8 },
  toast: { position: 'relative', display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, maxWidth: '100%', paddingBlock: 8, paddingInline: 8, borderRadius: 24, backgroundColor: 'var(--peca)', color: c.ink, fontSize: 16, fontWeight: 600, lineHeight: 1.35, boxShadow: 'var(--sobe)', pointerEvents: 'auto' }, alone: { paddingRight: 24 },
});

/** Quanto falta para já não se poder anular: um anel que se esvazia e os segundos. */
function Countdown({ ms }: { ms: number }) {
  const [left, setLeft] = useState(Math.round(ms / 1000)); useEffect(() => { const k = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000); return () => clearInterval(k); }, []);
  return <span aria-hidden {...stylex.props(s.count)}><svg width={28} height={28} viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth={2.5}><circle cx={14} cy={14} r={12} pathLength={1} {...stylex.props(s.drain, s.lasts(`${ms}ms`))} /></svg><span {...stylex.props(s.secs)}>{left}</span></span>;
}
const DESENHO: Record<Tom, LucideIcon> = { erro: TriangleAlert, guardado: Bookmark, copiado: Copy, enviado: Send, tirado: Trash2, marcado: CalendarCheck, tempo: Clock, gente: UsersRound, feito: Check, nota: Info };
const sobe = pinga(daBarra), cai = pinga(doSino);
function Toast({ note }: { note: Note }) {
  const tom = tomDoAviso(note.text);
  return <div {...stylex.props(s.slot)}><div ref={sobe} data-molha={tom} {...stylex.props(deckTheme, s.toast, !note.action && !note.to && s.alone)}><span aria-hidden className="v-gota"><Icon as={DESENHO[tom]} size={20} /></span><span {...stylex.props(s.says)}>{note.text}</span>{note.action && <Countdown ms={note.ms} />}{note.to && <Go to={note.to} onClick={() => clearToast(note.key)} style={s.toastAct}>{t('Abrir')}</Go>}{note.action && <button type="button" onClick={() => { note.action!.run(); clearToast(note.key); }} {...stylex.props(s.toastAct)}>{note.action.label}</button>}</div></div>;
}
const PAPER = { ...INK, '--float': c.float } as CSSProperties;
/** O desenho e a cor dizem para onde o aviso leva. */
const ABOUT: [string, LucideIcon, string][] = [['/mensagens', MessageCircle, 'fala'], ['/eventos', CalendarDays, 'data'], ['/grupos', UsersRound, 'grupo'], ['/perfil', UserRound, 'gente']];
/** O que alguém acabou de fazer: a cara, o nome e o que foi. Toca-se para abrir; com o dedo, atira-se para cima. */
function Alert({ note }: { note: Note }) {
  const who = note.who!, says = note.text.startsWith(who.name) ? note.text.slice(who.name.length).replace(/^:?\s*/, '') : note.text, from = useRef<number>(undefined), far = useRef(0);
  const move = (e: PointerEvent<HTMLElement>) => { if (from.current === undefined) return; far.current = Math.min(0, e.clientY - from.current); e.currentTarget.style.translate = `0 ${far.current}px`; };
  const up = (e: PointerEvent<HTMLElement>) => { if (from.current === undefined) return; from.current = undefined; const el = e.currentTarget; if (far.current > -28) { el.style.translate = ''; if (!still()) el.animate([{ translate: `0 ${far.current}px` }, { translate: '0 0' }], { duration: 340, easing: 'ease-out' }); return; } if (still()) return clearToast(note.key); el.animate([{ translate: `0 ${far.current}px` }, { translate: '0 -140%', opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' }).onfinish = () => clearToast(note.key); };
  const [, As, tone] = ABOUT.find(([at]) => note.to?.startsWith(at)) ?? ['', Bell, 'gente'];
  return <div ref={cai} data-molha="gente" className="v-aviso" style={PAPER} onPointerDown={(e) => { if (e.pointerType === 'touch') { from.current = e.clientY; far.current = 0; } }} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClickCapture={(e) => { if (far.current < -8) { e.preventDefault(); e.stopPropagation(); far.current = 0; } }}>
    <Go to={note.to ?? '/notificacoes'} draggable={false} onClick={() => clearToast(note.key)}><Avatar who={who} size={48} px={22} gap={2.5} seal={<span className="v-selo" data-tom={tone}><Icon as={As} size={12} /></span>} /><span className="v-diz"><b>{who.name}</b><small>{t('agora')}</small><span>{says}</span></span></Go><IconButton label={t('Fechar')} icon={X} size={16} onClick={() => clearToast(note.key)} />
  </div>;
}
/** Vai para a camada de topo, para se ver também por cima de uma caixa de diálogo aberta. */
function useTop(last: number | undefined) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = ref.current; if (last === undefined || !el?.showPopover) return; if (el.matches(':popover-open')) el.hidePopover(); el.showPopover(); }, [last]);
  return ref;
}
/** O que alguém fez aparece em cima, com a cara. O que tu fizeste confirma-se em baixo, e cada aviso novo empurra os outros. */
export function Toasts({ notes }: { notes: Note[] }) {
  const own = notes.filter((n) => !n.who), theirs = notes.filter((n) => n.who), low = useTop(own.at(-1)?.key), high = useTop(theirs.at(-1)?.key);
  return <>{own.length > 0 && <div ref={low} popover="manual" data-avisos {...stylex.props(s.stack)}>{own.map((n) => <Toast key={n.key} note={n} />)}</div>}{theirs.length > 0 && <div ref={high} popover="manual" className="v-pilha" style={PAPER}>{theirs.map((n) => <Alert key={n.key} note={n} />)}</div>}</>;
}
