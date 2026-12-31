// O que se abre a partir de um botão: no telemóvel sobe do fundo, onde o polegar chega; no resto nasce ao lado do botão. Serve menus, listas e calendários.
import * as stylex from '@stylexjs/stylex';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as Touch, type ReactNode, type RefObject } from 'react';
import { still } from './motion';
import { deckTheme } from '../theme/themes';
import { c } from '../theme/tokens.stylex';
import type { Seat } from './Menu';
import { bloom } from './bloom';
import { swallow } from './swallow';
import './menu.css';

const s = stylex.create({
  menu: { pointerEvents: 'auto', position: 'fixed', inset: 'auto', margin: 0, padding: 6, minWidth: 232, maxWidth: 'min(340px, calc(100vw - 16px))', maxHeight: 'min(70dvh, 560px)', overflowY: 'auto', borderWidth: 1, borderStyle: 'solid', borderColor: c.edge, borderRadius: 16, backgroundColor: c.paper, color: c.ink, boxShadow: c.float, transitionProperty: 'overlay, display', transitionDuration: '240ms', transitionBehavior: 'allow-discrete' },
  blocks: { padding: 8, minWidth: 264, borderWidth: 0, borderRadius: 24, backgroundColor: 'light-dark(#e9ecf2, #0f1117)', boxShadow: '0 0 0 1px light-dark(#0f11171a, #ffffff24), 0 32px 64px -24px #0f1117b3' },
  tall: { maxHeight: 'calc(100dvh - 16px)', padding: 12 },
  at: (left: number, top: number, transformOrigin: string) => ({ left, top, transformOrigin }),
});
const VARS = { '--paper': c.paper, '--ink': c.ink, '--hover': c.hover, '--edge': c.edge, '--muted': c.muted, '--link': c.link, '--solid': c.solid, '--on': c.onSolid } as CSSProperties;
export function Drop({ at, label, role, tall, box, onClose, onKeyDown, children }: { at: Seat; label: string; role: 'menu' | 'listbox' | 'dialog'; /** Precisa da altura toda: não corta no meio do ecrã. */ tall?: boolean; box: RefObject<HTMLDivElement | null>; onClose: () => void; onKeyDown?: (e: KeyboardEvent) => void; children: (close: () => void, low: boolean) => ReactNode }) {
  const [low] = useState(() => matchMedia('(max-width: 640px)').matches), pull = useRef<{ y: number; at: number; on: boolean }>(undefined), [pos, setPos] = useState<[number, number, string]>([-9999, 0, '0 0']);
  useEffect(() => {
    const el = box.current; if (!el) return; if (low && !still()) el.dataset.nasce = ''; el.showPopover?.();
    const first = el.querySelector<HTMLElement>('[aria-selected=true]') ?? el.querySelector<HTMLElement>('button, a'), ready = () => { first?.focus({ preventScroll: true }); if (first && el.scrollHeight > el.clientHeight + 1) el.scrollTop = first.offsetTop - (el.clientHeight - first.offsetHeight) / 2; };
    if (low) { el.style.touchAction = el.scrollHeight > el.clientHeight + 1 ? 'pan-y' : 'none'; bloom(el, at, true); ready(); return; }
    const w = el.offsetWidth, h = el.offsetHeight, left = Math.max(8, Math.min(at.x + at.w - w, innerWidth - w - 8)), top = at.y + at.h + 4 + h > innerHeight - 8 ? Math.max(8, at.y - h - 4) : at.y + at.h + 4; setPos([left, top, `${at.x + at.w / 2 - left}px ${at.y + at.h / 2 - top}px`]); ready();
  }, [at]);
  // Já no sítio, e antes de se pintar, encolhe-se até ao botão e abre a partir dele.
  useLayoutEffect(() => { const el = box.current; if (el && !low && pos[0] > -9999) bloom(el, at, true); }, [pos, low, at]);
  // Em folha, fecha-se primeiro e só sai da página depois de descer.
  const close = () => { if (low && box.current?.matches(':popover-open')) box.current.hidePopover(); else onClose(); };
  const drag = low ? {
    onPointerDown: (e: Touch<HTMLDivElement>) => { pull.current = e.isPrimary && !e.currentTarget.scrollTop && !(e.target as Element).closest('[data-roda]') ? { y: e.clientY, at: e.timeStamp, on: false } : undefined; },
    onPointerMove: (e: Touch<HTMLDivElement>) => { const p = pull.current, el = e.currentTarget; if (!p || !e.buttons) return; const y = e.clientY - p.y; if (!p.on) { if (Math.abs(y) < 8) return; p.on = true; el.setPointerCapture(e.pointerId); el.style.transition = 'none'; } el.style.translate = `0 ${Math.max(0, y)}px`; },
    onPointerUp: (e: Touch<HTMLDivElement>) => { const p = pull.current, el = e.currentTarget; pull.current = undefined; if (!p?.on) return; const y = e.clientY - p.y; el.style.transition = ''; el.style.translate = ''; if (y > 90 || y / Math.max(1, e.timeStamp - p.at) > 0.5) { delete el.dataset.nasce; close(); } },
    onPointerCancel: (e: Touch<HTMLDivElement>) => { pull.current = undefined; e.currentTarget.style.transition = ''; e.currentTarget.style.translate = ''; },
  } : {};
  // Tocar fora só fecha o que se abriu: esse toque não carrega no que está por baixo nem fecha a janela de onde ele saiu.
  useEffect(() => { const out = (e: PointerEvent) => { if (box.current?.matches(':popover-open') && !box.current.contains(e.target as Node)) { swallow(e); if (e.pointerType !== 'mouse') e.stopPropagation(); } }; addEventListener('pointerdown', out, true); return () => removeEventListener('pointerdown', out, true); }, []);
  const look = low ? { className: `${stylex.props(deckTheme).className} n-folha`, style: VARS } : stylex.props(deckTheme, s.menu, role !== 'dialog' && s.blocks, tall && s.tall, s.at(...pos));
  return <div ref={box} popover="auto" role={role} aria-label={label} data-blocos={role !== 'dialog' || undefined} onToggle={(e) => { if (e.newState !== 'closed') return; const el = e.currentTarget; if (low && !('nasce' in el.dataset)) setTimeout(onClose, 400); else bloom(el, at, false, onClose); }} onKeyDown={onKeyDown} {...drag} {...look} style={{ ...look.style, ...(!low && { ...VARS, ...(role === 'listbox' && { minWidth: Math.max(at.w, 216) }) }) }}>{children(close, low)}</div>;
}
