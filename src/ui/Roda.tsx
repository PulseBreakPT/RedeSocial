// O menu do site: uma roda que nasce do botão. Perto do centro escolhe-se a área; puxar para fora mostra o que se pode fazer com ela.
// Arrasta-se e larga-se num gesto só, ou toca-se. Nada corre sem se ter visto o nome do que se vai fazer.
import { ArrowLeft, X } from 'lucide-react';
import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type ReactNode } from 'react';
import { fold } from '../../core/text';
import { t } from '../lib/i18n';
import { feel } from '../lib/touch';
import { Go, Icon } from './controls';
import type { Item, Items, Quick, Seat } from './Menu';
import { still } from './motion';
import { arco, arrumar, BURACO, curto, DENTRO, fatia, fatias, FORA, lugar, meio, MEIO, qual, VOLTA } from './roda-contas';
import './roda.css';

export function Roda({ at, label, items, quick, pick, onClose }: { at: Seat; label: string; items: Items | (() => Items); quick?: Quick; pick?: boolean | undefined; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null), refs = useRef<(HTMLElement | null)[]>([]), tiles = useRef<(HTMLElement | null)[]>([]), subs = useRef<(HTMLElement | null)[]>([]), id = useId();
  const [first] = useState(() => arrumar(typeof items === 'function' ? items() : items, quick)), [deep, setDeep] = useState<Item[]>([]), up = deep.at(-1), list = up ? arrumar(up.more ?? []) : first, n = list.length;
  const [act, setAct] = useState(-1), [sub, setSub] = useState(-1), now = list[act], kids = now?.more ? arrumar(now.more) : [], ring = kids.length ? arco(kids, meio(act, n)) : undefined, kid = ring && kids[sub];
  // O que os gestos leem entre dois desenhos.
  const s = useRef({ act, sub, list, ring, kids, n, deep }); s.current = { act, sub, list, ring, kids, n, deep };
  const m = useRef({ p: -Math.PI / 2, d: 0, o: 0, vp: 0, vd: 0, vo: 0, out: false, raf: 0 }), bounds = useRef<[number, number][]>([]), gone = useRef(false), done = useRef(false);
  const [seat] = useState(() => {
    const k = Math.min(1, (Math.min(innerWidth, innerHeight) - 12) / (FORA[1] * 2 + 8)), r = (first.some((i) => i.more) ? FORA[1] + 4 : DENTRO[1] + 10) * k, fit = (x: number, w: number) => Math.max(Math.min(r + 6, w / 2), Math.min(w - r - 6, x));
    return { k, x: fit(at.x + at.w / 2, innerWidth), y: fit(at.y + at.h / 2, innerHeight) };
  });
  const draw = () => {
    const { p, d, o } = m.current, { n, act, list } = s.current; bounds.current = fatias(n, p, Math.max(0, d)); const turn = (1 - o) * -.7;
    bounds.current.forEach(([a, b], i) => {
      const el = tiles.current[i], on1 = refs.current[i]; if (!el) return; const on = i === act, r1 = Math.max(34, (DENTRO[1] + (on ? 4 * Math.min(1, d) : 0)) * o), r0 = Math.max(20, DENTRO[0] * Math.min(1, o)); el.style.clipPath = `path('${fatia(Math.min(r0, r1 - 8), r1, a + turn, b + turn)}')`;
      const c = (a + b) / 2 + turn, r = (r0 + r1) / 2, k = lugar(list[i]!.label, i, n), q = Math.max(0, 1 - d / .6) * Math.min(1, o); if (on1) on1.style.transform = `translate(${(MEIO + Math.cos(c) * r + (k?.x ?? 0) * q).toFixed(1)}px, ${(MEIO + Math.sin(c) * r + (k?.y ?? 0) * q).toFixed(1)}px) translate(-50%, -50%)`;
    });
  };
  const run = useRef(() => {}); run.current = () => {
    const k = m.current; if (k.raf) return; let last = performance.now();
    const tick = (t: number) => {
      const dt = Math.min(.032, (t - last) / 1000), h = dt / 4, { act, n } = s.current, goal = { p: act < 0 ? k.p : k.p + curto(meio(act, n) - k.p), d: act < 0 || n < 3 ? 0 : .85, o: k.out ? 0 : 1 }; last = t;
      const pull = (x: 'p' | 'd' | 'o', v: 'vp' | 'vd' | 'vo', f: number, damp: number) => { for (let i = 0; i < 4; i++) { k[v] += ((goal[x] - k[x]) * f - k[v] * 2 * damp * Math.sqrt(f)) * h; k[x] += k[v] * h; } };
      pull('p', 'vp', 620, .92); pull('d', 'vd', 420, .86); pull('o', 'vo', k.out ? 900 : 420, k.out ? 1 : .74); draw();
      if ((['p', 'd', 'o'] as const).every((x) => Math.abs(goal[x] - k[x]) < .002) && Math.abs(k.vp) + Math.abs(k.vd) + Math.abs(k.vo) < .05) { k.p = goal.p; k.d = goal.d; k.o = goal.o; k.raf = 0; draw(); return; }
      k.raf = requestAnimationFrame(tick);
    };
    if (still()) { const { act, n } = s.current; k.p = act < 0 ? k.p : meio(act, n); k.d = act < 0 || n < 3 ? 0 : .85; k.o = k.out ? 0 : 1; draw(); return; } k.raf = requestAnimationFrame(tick);
  };
  const end = () => { if (done.current) return; done.current = true; onClose(); };
  const close = () => { if (gone.current) return; gone.current = true; const el = box.current; if (el) el.dataset.sai = ''; if (still() || !el?.showPopover) { el?.hidePopover?.(); return end(); } m.current.out = true; run.current(); setTimeout(() => { if (el.matches(':popover-open')) el.hidePopover(); end(); }, 200); };
  const aim = (i: number, j = -1) => { if (i !== s.current.act || j !== s.current.sub) { if (i >= 0) feel('toque'); s.current.act = i; s.current.sub = j; setAct(i); setSub(j); run.current(); } };
  const dive = (i: Item) => { setDeep([...deep, i]); setAct(-1); setSub(-1); Object.assign(m.current, { o: .55, vo: 0, d: 0, vd: 0, p: -Math.PI / 2 }); }, back = () => { setDeep(deep.slice(0, -1)); setAct(-1); setSub(-1); Object.assign(m.current, { o: 1.15, vo: 0, d: 0, vd: 0 }); };
  const does = (i: Item) => { if (gone.current) return; close(); i.run?.(); };
  const chega = useRef({ close, back }); chega.current = { close, back };
  useLayoutEffect(() => { draw(); run.current(); }, [deep.length, act, n]);
  useLayoutEffect(() => { const el = box.current!, k = m.current, back = document.activeElement as HTMLElement | null; el.showPopover?.();
    // O gesto de voltar atrás fecha a roda, e não a página.
    type Vigia = { oncancel: ((e: Event) => void) | null; onclose: (() => void) | null; destroy(): void }; const Make = (globalThis as { CloseWatcher?: new () => Vigia }).CloseWatcher; let vigia: Vigia | undefined; try { vigia = Make && new Make(); if (vigia) vigia.onclose = () => chega.current.close(); } catch { /* fica a tecla Esc */ }
    return () => { cancelAnimationFrame(k.raf); k.raf = 0; vigia?.destroy(); if (el.contains(document.activeElement) || document.activeElement === document.body) back?.focus?.({ preventScroll: true }); }; }, []);
  useEffect(() => { const on = list.findIndex((i) => i.on); refs.current[pick && on >= 0 ? on : 0]?.focus({ preventScroll: true }); }, [deep.length]);
  useEffect(() => {
    // Ouve-se na janela: o dedo que abriu a roda pode nunca ter chegado a tocar nela.
    let from: { id: number; x: number; y: number; at: number; moved: boolean; own: boolean } | undefined;
    const mine = (e: Event) => e.target instanceof Node && !!box.current?.contains(e.target), polar = (e: PointerEvent) => { const x = (e.clientX - seat.x) / seat.k, y = (e.clientY - seat.y) / seat.k; return [Math.hypot(x, y), Math.atan2(y, x)] as const; };
    const find = (e: PointerEvent, loose: boolean) => {
      const [r, a] = polar(e), k = s.current; if (r < BURACO) return aim(-1);
      if (k.act >= 0 && k.ring && r >= DENTRO[1] + 3) { const j = qual(a, k.ring); if (j >= 0) return aim(k.act, loose || r < FORA[1] + 14 ? j : -1); const first = k.ring[0]![0], last = k.ring.at(-1)![1]; if (loose && VOLTA - (last - first) < .4) return; }
      if (!loose && r > (k.ring ? FORA[1] : DENTRO[1]) + 18) return aim(-1);
      // Enquanto o dedo estiver em cima da fatia aberta, ela não foge; só troca ao sair dela.
      aim(qual(a, bounds.current));
    };
    const down = (e: PointerEvent) => { if (!mine(e)) return; e.stopPropagation(); if (!e.isPrimary || e.button) return; from = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, moved: false, own: true }; tapped = { act: s.current.act, sub: s.current.sub }; if (polar(e)[0] <= FORA[1] + 18) find(e, false); };
    let tapped = { act: -1, sub: -1 };
    // O gesto já decidiu tudo: o clique que o navegador manda a seguir não carrega noutra coisa, nem na página por baixo.
    const eat = () => { const stop = (k: Event) => { if (k.isTrusted) { k.preventDefault(); k.stopPropagation(); } }; addEventListener('click', stop, true); setTimeout(() => removeEventListener('click', stop, true), 320); };
    const move = (e: PointerEvent) => {
      if (gone.current) return; if (e.pointerType === 'mouse' && !e.buttons) return find(e, false); if (!e.isPrimary) return;
      from ??= { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, moved: false, own: false }; if (from.id !== e.pointerId) return; if (mine(e)) e.stopPropagation();
      if (!from.moved) { if (Math.hypot(e.clientX - from.x, e.clientY - from.y) < 12) return; from.moved = true; } find(e, true);
    };
    const lift = (e: PointerEvent) => {
      const f = from; from = undefined; if (!f || f.id !== e.pointerId || gone.current) return; if (f.own) e.stopPropagation(); if (!f.own && !f.moved) return; eat();
      const [r] = polar(e), k = s.current; if (r < BURACO) { if (f.moved) return f.own ? undefined : chega.current.close(); return k.deep.length ? chega.current.back() : chega.current.close(); }
      if (k.act < 0) return chega.current.close(); const j = k.sub, i = k.list[k.act]!; if (j >= 0) return subs.current[j]?.click();
      // Um toque rápido numa fatia sem nome à vista só a mostra; o segundo é que a faz.
      const seen = f.moved || e.pointerType === 'mouse' || e.timeStamp - f.at > 300 || tapped.act === k.act || !!lugar(i.label, k.act, k.n); if (i.more ? !k.ring && !f.moved : seen) refs.current[k.act]?.click();
    };
    const drop = (e: PointerEvent) => { if (from?.id === e.pointerId) from = undefined; }, hold = (e: TouchEvent) => { if (e.cancelable) e.preventDefault(); };
    addEventListener('pointerdown', down, true); addEventListener('pointermove', move, true); addEventListener('pointerup', lift, true); addEventListener('pointercancel', drop, true); addEventListener('touchmove', hold, { passive: false, capture: true }); const resize = () => chega.current.close(); addEventListener('resize', resize);
    return () => { removeEventListener('pointerdown', down, true); removeEventListener('pointermove', move, true); removeEventListener('pointerup', lift, true); removeEventListener('pointercancel', drop, true); removeEventListener('touchmove', hold, true); removeEventListener('resize', resize); };
  }, []);
  const key = (e: KeyboardEvent) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], far = sub >= 0, all = far ? subs.current : refs.current, size = far ? kids.length : n, at = all.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (far) { aim(act); refs.current[act]?.focus(); } else if (deep.length) back(); else close(); return; }
    // Escrever a primeira letra salta para o que começa por ela.
    if (!d && e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) { const l = far ? kids : list, k = l.findIndex((_, q) => fold(l[(at + 1 + q) % size]!.label).startsWith(fold(e.key))); e.preventDefault(); e.stopPropagation(); if (k >= 0) all[(at + 1 + k) % size]?.focus(); return; }
    const to = d ? (at + d + size) % size : e.key === 'Home' ? 0 : e.key === 'End' ? size - 1 : -1; if (to < 0) return; e.preventDefault(); all[to]?.focus();
  };
  // No centro lê-se o que está escolhido, na horizontal. O que já se lê na fatia não se repete aqui, a não ser que traga uma explicação.
  const big = kid?.cara || kid?.note ? kid : now && (now.icon || now.rosto) ? now : undefined, role = pick ? 'option' : 'menuitem';
  const face = (i: Item): ReactNode => i.rosto ?? (i.icon && <Icon as={i.icon} size={i.cara ? 28 : 22} filled={!i.cara && !!i.on} />);
  const bits = (i: Item, vivo: boolean) => ({ 'data-on': i.on ? '' : undefined, 'data-perigo': i.danger ? '' : undefined, 'data-vivo': vivo ? '' : undefined }), count = (i: Item) => [!!i.n && i.n, i.note].filter(Boolean).join(' ');
  const part = (i: Item, inner: ReactNode, rest: { ref: (el: HTMLElement | null) => void; onFocus: (e: FocusEvent<HTMLElement>) => void }, vivo: boolean, go: () => void, style?: CSSProperties) => { const all = { className: 'rd-b', ...rest, ...bits(i, vivo) }; return i.to ? <Go to={i.to} role={role} {...all} ground={style} onClick={() => close()}>{inner}</Go>
    : <button type="button" role={i.cara ? 'menuitemradio' : role} {...(i.cara && { 'aria-checked': !!i.on })} {...(pick && { 'aria-selected': !!i.on })} {...(i.more && { 'aria-haspopup': 'menu' as const, 'aria-expanded': now === i && !!ring })} aria-label={i.cara ? i.label : undefined} {...all} style={style} onClick={go}>{inner}</button>; };
  const seen = (e: FocusEvent<HTMLElement>) => e.currentTarget.matches(':focus-visible');
  return (
    <div ref={box} popover="manual" role={pick ? 'listbox' : 'menu'} aria-label={up?.label ?? label} className="rd" data-mexe={act >= 0 || undefined} onKeyDown={key} onClick={(e) => e.stopPropagation()} onContextMenu={(e) => e.preventDefault()} style={{ '--x': `${seat.x}px`, '--y': `${seat.y}px`, '--k': seat.k } as CSSProperties}>
      <div className="rd-roda">
        <i className="rd-riscos" aria-hidden="true" data-longe={ring ? '' : undefined} />
        {list.map((i, k) => <Fragment key={`${deep.length}${i.label}${k}`}><i ref={(el) => { tiles.current[k] = el; }} className="rd-fatia" aria-hidden="true" {...bits(i, k === act)} />
          {part(i, <>{face(i)}<b data-cabe={lugar(i.label, k, n) ? '' : undefined} style={{ maxWidth: lugar(i.label, k, n)?.w }} data-so={(!i.icon && !i.rosto) || undefined}>{i.label}</b>{!!i.n && <i className="rd-conta" aria-hidden="true">{Math.min(i.n, 99)}</i>}{count(i) && <span className="rd-nota">, {count(i)}</span>}</>, { ref: (el) => { refs.current[k] = el; }, onFocus: (e) => { if (seen(e)) aim(k); } }, k === act, () => {
            if (!i.more) return does(i); const l = arrumar(i.more); if (!arco(l, 0)) return dive(i); aim(k, 0); requestAnimationFrame(() => subs.current[0]?.focus({ preventScroll: true }));
          })}</Fragment>)}
        {ring && kids.map((i, k) => { const [a, b] = ring[k]!, c = (a + b) / 2, low = Math.sin(c) > .2, r = low ? 171 : 162, [x, y] = low ? [b, a] : [a, b], p = (q: number) => `${(MEIO + Math.cos(q) * r).toFixed(1)} ${(MEIO + Math.sin(q) * r).toFixed(1)}`, vivo = k === sub;
          return <Fragment key={`${act}${i.label}${k}`}><i className="rd-fatia rd-longe" aria-hidden="true" {...bits(i, vivo)} style={{ clipPath: `path('${fatia(FORA[0], FORA[1], a, b, 5, 10)}')`, '--i': k } as CSSProperties} />
            {!i.cara && <svg viewBox="0 0 400 400" aria-hidden="true" className="rd-letra" {...bits(i, vivo)} style={{ '--i': k } as CSSProperties}><path id={`${id}${k}`} d={`M${p(x)}A${r} ${r} 0 ${b - a > Math.PI ? 1 : 0} ${low ? 0 : 1} ${p(y)}`} /><text><textPath href={`#${id}${k}`} startOffset="50%">{i.label}</textPath></text></svg>}
            {part(i, i.cara ? face(i) : <span className="rd-nota">{i.label}{i.note && `, ${i.note}`}</span>, { ref: (el) => { subs.current[k] = el; }, onFocus: (e) => { if (seen(e)) aim(act, k); } }, vivo, () => (i.more ? dive(i) : does(i)), { transform: `translate(${(MEIO + Math.cos(c) * 166).toFixed(1)}px, ${(MEIO + Math.sin(c) * 166).toFixed(1)}px) translate(-50%, -50%)` })}</Fragment>; })}
        <button type="button" className="rd-meio" aria-label={deep.length ? t('Voltar') : t('Fechar')} tabIndex={-1} onClick={() => (deep.length ? back() : close())}>
          {big ? <span key={big.label} aria-hidden="true">{!!big.n && <em>{big.n}</em>}<b data-pequeno={largo2(big.label) || undefined}>{big.label}</b>{big.note && <small>{big.note}</small>}</span> : now?.note ? <span key={now.label} aria-hidden="true"><small>{now.note}</small></span> : <span aria-hidden="true"><Icon as={deep.length ? ArrowLeft : X} size={20} /><small>{up?.label ?? label}</small></span>}
        </button>
      </div>
    </div>
  );
}
/** Nomes compridos leem-se mais pequenos no centro. */
const largo2 = (s: string) => s.length > 14 || s.split(' ').some((w) => w.length > 10);
