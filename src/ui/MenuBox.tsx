// O que se vê quando um menu abre: as ações, a fila de ícones e o segundo nível. Fora do arranque.
import * as stylex from '@stylexjs/stylex';
import { ArrowLeft, Check, ChevronDown } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as Touch } from 'react';
import { t } from '../lib/i18n';
import { deckTheme } from '../theme/themes';
import { c, ease } from '../theme/tokens.stylex';
import { Go, Icon } from './controls';
import type { Item, Items, Quick, Seat } from './Menu';
import { Submenu } from './Submenu';
import { swallow } from './swallow';
import './menu.css';

const pop = stylex.keyframes({ from: { opacity: 0, transform: 'scale(.82)' } });
const s = stylex.create({
  quick: { display: 'flex', gap: 2, padding: 4 },
  quickOne: { display: 'grid', placeItems: 'center', width: 44, height: 44, borderRadius: '50%', color: { default: c.second, ':hover': c.like }, backgroundColor: { default: 'transparent', ':hover': c.hover }, transitionProperty: 'scale', transitionDuration: '120ms', scale: { default: null, ':hover': 1.14 }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 },
  quickOn: { color: c.like, backgroundColor: c.hover },
  menu: { pointerEvents: 'auto', position: 'fixed', inset: 'auto', margin: 0, padding: 6, minWidth: 232, maxWidth: 'min(340px, calc(100vw - 16px))', maxHeight: 'min(70dvh, 560px)', overflowY: 'auto', borderWidth: 1, borderStyle: 'solid', borderColor: c.edge, borderRadius: 16, backgroundColor: c.paper, color: c.ink, boxShadow: c.float, animationName: pop, animationDuration: '190ms', animationTimingFunction: ease.out },
  item: { display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 44, paddingInline: 12, borderRadius: 8, fontSize: 16, fontWeight: 500, textAlign: 'left', color: c.ink, backgroundColor: { default: 'transparent', ':hover': c.hover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 },
  aside: { transform: 'rotate(-90deg)', color: c.muted }, back: { color: c.muted, fontWeight: 600 },
  itemRed: { color: c.danger },
  itemNote: { display: 'block', fontSize: 13, fontWeight: 400, color: c.muted, lineHeight: 1.35, paddingBottom: 3 },
  at: (left: number, top: number, transformOrigin: string) => ({ left, top, transformOrigin }),
  grow: { flexGrow: 1 },
});

/** No telemóvel o menu sobe do fundo, onde o polegar chega; no resto nasce ao lado do botão. */
const LOW = { '--paper': c.paper, '--ink': c.ink, '--hover': c.hover, '--edge': c.edge } as CSSProperties;
export function MenuBox({ at, label, items, quick, onClose }: { at: Seat; label: string; items: Items | (() => Items); quick: Quick; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null), [low] = useState(() => matchMedia('(max-width: 640px)').matches), pull = useRef<{ y: number; at: number; on: boolean }>(undefined), [pos, setPos] = useState<[number, number, string]>([-9999, 0, '0 0']), [deep, setDeep] = useState<Item>(), [fly, setFly] = useState<{ row: HTMLElement; of: Item }>(), leave = useCallback((focus?: boolean) => setFly((f) => { if (focus) f?.row.focus(); return undefined; }), []);
  useEffect(() => { const el = box.current; if (!el) return; el.showPopover?.(); if (low) { el.style.touchAction = el.scrollHeight > el.clientHeight + 1 ? 'pan-y' : 'none'; el.querySelector<HTMLElement>('button, a')?.focus({ preventScroll: true }); return; } const w = el.offsetWidth, h = el.offsetHeight, left = Math.max(8, Math.min(at.x + at.w - w, innerWidth - w - 8)), top = at.y + at.h + 4 + h > innerHeight - 8 ? Math.max(8, at.y - h - 4) : at.y + at.h + 4; setPos([left, top, `${at.x + at.w / 2 - left}px ${at.y + at.h / 2 - top}px`]); el.querySelector<HTMLElement>('button, a')?.focus({ preventScroll: true }); }, [at]);
  // Em folha, fecha-se primeiro e só sai da página depois de descer.
  const close = () => { if (low && box.current?.matches(':popover-open')) box.current.hidePopover(); else onClose(); };
  const drag = low ? {
    onPointerDown: (e: Touch<HTMLDivElement>) => { pull.current = e.isPrimary && !e.currentTarget.scrollTop ? { y: e.clientY, at: e.timeStamp, on: false } : undefined; },
    onPointerMove: (e: Touch<HTMLDivElement>) => { const p = pull.current, el = e.currentTarget; if (!p || !e.buttons) return; const y = e.clientY - p.y; if (!p.on) { if (Math.abs(y) < 8) return; p.on = true; el.setPointerCapture(e.pointerId); el.style.transition = 'none'; } el.style.translate = `0 ${Math.max(0, y)}px`; },
    onPointerUp: (e: Touch<HTMLDivElement>) => { const p = pull.current, el = e.currentTarget; pull.current = undefined; if (!p?.on) return; const y = e.clientY - p.y; el.style.transition = ''; el.style.translate = ''; if (y > 90 || y / Math.max(1, e.timeStamp - p.at) > 0.5) close(); },
    onPointerCancel: (e: Touch<HTMLDivElement>) => { pull.current = undefined; e.currentTarget.style.transition = ''; e.currentTarget.style.translate = ''; },
  } : {};
  const some = (l: Items) => l.filter((i): i is Item => !!i), all = some(typeof items === 'function' ? items() : items), list = deep ? some(deep.more ?? []) : all;
  // Tocar fora só fecha o menu: esse toque não carrega no que está por baixo nem fecha a janela de onde ele saiu.
  useEffect(() => { const out = (e: PointerEvent) => { if (box.current?.matches(':popover-open') && !box.current.contains(e.target as Node)) { swallow(e); if (e.pointerType !== 'mouse') e.stopPropagation(); } }; addEventListener('pointerdown', out, true); return () => removeEventListener('pointerdown', out, true); }, []);
  // Com rato abre ao lado; ao toque, o menu passa a mostrar o segundo nível no mesmo sítio.
  const dive = (i: Item, row: HTMLElement) => { if (matchMedia('(hover: hover)').matches) setFly({ row, of: i }); else setDeep(i); };
  const move = (e: React.KeyboardEvent) => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const all = [...box.current!.querySelectorAll<HTMLElement>('button, a')], i = all.indexOf(document.activeElement as HTMLElement); all[(i + d + all.length) % all.length]?.focus(); };
  return (
    <div ref={box} popover="auto" role="menu" aria-label={label} onToggle={(e) => { if (e.newState === 'closed') { if (low) setTimeout(onClose, 260); else onClose(); } }} onKeyDown={move} {...drag} {...(low ? { className: `${stylex.props(deckTheme).className} n-folha`, style: LOW } : stylex.props(deckTheme, s.menu, s.at(...pos)))}>
          {quick && <div role="group" aria-label={t('Reagir')} {...stylex.props(s.quick)}>{quick.map((q) => <button key={q.label} type="button" role="menuitemradio" aria-checked={q.on} aria-label={q.label} data-dica={q.label} onClick={() => { close(); q.run(); }} {...stylex.props(s.quickOne, q.on && s.quickOn)}><Icon as={q.icon} size={24} /></button>)}</div>}
          {deep && <button type="button" role="menuitem" onClick={() => setDeep(undefined)} {...stylex.props(s.item, s.back)}><Icon as={ArrowLeft} size={19} />{deep.label}</button>}
          {list.map((i) => <Row key={i.label} i={i} close={close} dive={dive} open={fly?.of.label === i.label} />)}
          {fly && <Submenu row={fly.row} label={fly.of.label} onLeave={leave}>{some(fly.of.more ?? []).map((i) => <Row key={i.label} i={i} close={close} dive={dive} />)}</Submenu>}
        </div>
  );
}

function Row({ i, close, dive, open }: { i: Item; close: () => void; dive: (i: Item, row: HTMLElement) => void; open?: boolean }) {
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined), inner = <>{i.icon && <Icon as={i.icon} size={19} />}<span {...stylex.props(s.grow)}>{i.label}{i.note && <span {...stylex.props(s.itemNote)}>{i.note}</span>}</span>{i.on && <Icon as={Check} size={18} />}{i.more && <Icon as={ChevronDown} size={18} style={s.aside} />}</>;
  if (i.to) return <Go to={i.to} role="menuitem" onClick={close} style={s.item}>{inner}</Go>;
  return <button type="button" role="menuitem" {...(i.more && { 'aria-haspopup': 'menu', 'aria-expanded': !!open, onPointerEnter: (e: React.PointerEvent<HTMLElement>) => { const row = e.currentTarget; if (e.pointerType === 'mouse') wait.current = setTimeout(() => dive(i, row), 90); }, onPointerLeave: () => clearTimeout(wait.current), onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => { if (e.key === 'ArrowRight') { e.stopPropagation(); e.preventDefault(); dive(i, e.currentTarget); } } })} onClick={(e) => { if (i.more) return dive(i, e.currentTarget); close(); i.run?.(); }} {...stylex.props(s.item, i.danger && s.itemRed)}>{inner}</button>;
}
