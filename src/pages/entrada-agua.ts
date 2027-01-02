// A entrada é a primeira coisa que se toca no Lusorae, e é ela que mostra de que é feito o site. A escolha entre conta nova e a de sempre é uma gota que se arrasta;
// o botão é um copo que enche com o que já está certo no formulário, e quando transborda está pronto. Chega depois da página: sem isto, tudo funciona na mesma.
import { still } from '../ui/motion';
import { bate, calma, energia, ondula } from '../ui/motor/mare-contas';
import { between, rich, tick } from '../ui/motor/spring';
import { cheio, copo, gota, ladoDe } from './entrada-agua-contas';
import './entrada-agua.css';

const NS = 'http://www.w3.org/2000/svg', quiet = { passive: true } as const;
const desenho = (n: number) => { const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('aria-hidden', 'true'); svg.dataset.agua = ''; svg.append(...Array.from({ length: n }, () => document.createElementNS(NS, 'path'))); return svg; };
const mexe = () => !still() && rich();

/** A gota da escolha. Corre para o lado certo, segue o dedo e deixa a letra branca só onde a cobre. */
function escolha(box: HTMLElement) {
  const svg = desenho(2), [corpo, luz] = [...svg.children] as SVGPathElement[], letras = document.createElement('span'), buttons = [...box.querySelectorAll('button')]; if (buttons.length !== 2) return () => {};
  letras.className = 'en-letras'; letras.setAttribute('aria-hidden', 'true'); letras.append(...buttons.map((b) => Object.assign(document.createElement('b'), { textContent: b.textContent }))); box.append(svg, letras); box.dataset.liquida = '';
  let w = 0, h = 0, frame = 0, last = 0, drag: { from: number; x: number; v: number; at: number; moved: boolean } | undefined, held = false; const at = { l: 0, r: 0, vl: 0, vr: 0, o: 0, vo: 0 };
  const half = () => w / 2, goal = () => { const on = buttons[1]!.getAttribute('aria-pressed') === 'true' ? 1 : 0; return { l: on * half(), r: (on + 1) * half() }; };
  const draw = () => { const d = gota(at.l, at.r, h, half(), at.o); corpo!.setAttribute('d', d); luz!.setAttribute('d', d); letras.style.clipPath = `path("${d}")`; };
  const run = (now: number) => {
    const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60; last = now; let g = goal();
    if (drag?.moved) { const c = between(drag.x, h / 2, w - h / 2), side = half() / 2; g = { l: between(c - side, 0, half()), r: between(c + side, half(), w) }; }
    // A cabeça vai à frente e a cauda só depois larga o sítio: é isso que a estica.
    const right = g.l + g.r > at.l + at.r, head = { stiff: 250, damp: 22 }, tail = { stiff: 120, damp: 19 };
    [at.l, at.vl] = tick(at.l, at.vl, g.l, dt, right ? tail : head); [at.r, at.vr] = tick(at.r, at.vr, g.r, dt, right ? head : tail); [at.o, at.vo] = tick(at.o, at.vo, between((at.vl + at.vr) * .006, -9, 9), dt, { stiff: 210, damp: 11 }); draw();
    if (!drag && Math.abs(g.l - at.l) + Math.abs(g.r - at.r) + Math.abs(at.o) < .3 && Math.abs(at.vl) + Math.abs(at.vr) + Math.abs(at.vo) < 3) { Object.assign(at, g, { vl: 0, vr: 0, o: 0, vo: 0 }); draw(); frame = 0; last = 0; } else frame = requestAnimationFrame(run);
  };
  const wake = () => { if (!w) return; if (!mexe()) { cancelAnimationFrame(frame); frame = 0; Object.assign(at, goal(), { vl: 0, vr: 0, o: 0, vo: 0 }); draw(); } else if (!frame) { last = 0; frame = requestAnimationFrame(run); } };
  const size = new ResizeObserver(() => { w = svg.clientWidth; h = svg.clientHeight; if (!w) return; if (!frame) Object.assign(at, goal()); draw(); }); size.observe(box);
  const eye = new MutationObserver(wake); eye.observe(box, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
  const x = (e: PointerEvent) => e.clientX - svg.getBoundingClientRect().left;
  const down = (e: PointerEvent) => { if (!e.isPrimary || e.button) return; held = false; drag = { from: x(e), x: x(e), v: 0, at: e.timeStamp, moved: false }; at.vo += 90 * Math.sign(x(e) - w / 2); wake(); };
  const move = (e: PointerEvent) => { if (!drag || !e.isPrimary) return; const n = x(e), dt = Math.max(1, e.timeStamp - drag.at) / 1000; drag.v = drag.v * .6 + ((n - drag.x) / dt) * .4; drag.x = n; drag.at = e.timeStamp; if (Math.abs(n - drag.from) > 8) drag.moved = true; };
  const up = (e: PointerEvent) => { const d = drag; drag = undefined; if (!d) return; if (d.moved && e.type === 'pointerup') { buttons[ladoDe(d.x, d.v, w)]!.click(); held = true; setTimeout(() => { held = false; }, 60); } wake(); };
  /** Depois de arrastar, o clique que o navegador junta ao largar não conta outra vez. */
  const click = (e: MouseEvent) => { if (held && e.isTrusted) { e.stopPropagation(); e.preventDefault(); held = false; } };
  box.addEventListener('pointerdown', down, quiet); addEventListener('pointermove', move, quiet); addEventListener('pointerup', up, quiet); addEventListener('pointercancel', up, quiet); box.addEventListener('click', click, true);
  return () => { cancelAnimationFrame(frame); size.disconnect(); eye.disconnect(); box.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); box.removeEventListener('click', click, true); svg.remove(); letras.remove(); delete box.dataset.liquida; };
}

/** Um botão com água. `nivel` diz até onde enche; enquanto espera pela resposta, a água não pára. */
function enche(button: HTMLButtonElement, nivel: () => number) {
  const svg = desenho(2), [fundo, frente] = [...svg.children] as SVGPathElement[]; button.prepend(svg); button.dataset.copo = '';
  let w = 0, h = 0, water = calma(), level = 0, speed = 0, frame = 0, last = 0, before = nivel(), t = 0;
  const draw = () => { fundo!.setAttribute('d', copo(w, h, level, water.h)); frente!.setAttribute('d', copo(w, h, level * .5, [...water.h].reverse(), .8, 2.4)); };
  const run = (now: number) => {
    const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60, to = nivel(), busy = button.disabled; last = now; t += dt;
    if (to !== before) { water = bate(water, to > before ? .5 : .1, to > before ? -110 : 60); button.toggleAttribute('data-pronto', to >= 1); before = to; }
    [level, speed] = tick(level, speed, to, dt, { stiff: 70, damp: 11 }); if (busy) water = bate(water, .5 + .45 * Math.sin(t * 5), 7); water = ondula(water, dt); draw();
    if (document.hidden || !busy && Math.abs(to - level) < .002 && Math.abs(speed) < .01 && energia(water) < .06) { level = to; speed = 0; water = calma(); draw(); frame = 0; last = 0; } else frame = requestAnimationFrame(run);
  };
  const wake = () => { if (!w) return; if (!svg.isConnected) button.prepend(svg); if (!mexe()) { cancelAnimationFrame(frame); frame = 0; level = nivel(); button.toggleAttribute('data-pronto', level >= 1); draw(); } else if (!frame && !document.hidden) { last = 0; frame = requestAnimationFrame(run); } };
  const size = new ResizeObserver(() => { w = svg.clientWidth; h = svg.clientHeight; if (w) { draw(); wake(); } }); size.observe(button);
  const splash = (e: PointerEvent, force: number) => { const r = button.getBoundingClientRect(); if (mexe()) water = bate(water, between((e.clientX - r.left) / (r.width || 1), 0, 1), force); wake(); };
  const down = (e: PointerEvent) => splash(e, 120), into = (e: PointerEvent) => splash(e, 60), move = (e: PointerEvent) => { if (e.pointerType === 'mouse') splash(e, between(Math.abs(e.movementX), 0, 14)); };
  const eye = new MutationObserver(wake); eye.observe(button, { attributes: true, attributeFilter: ['disabled'], childList: true }); button.toggleAttribute('data-pronto', before >= 1);
  button.addEventListener('pointerdown', down, quiet); button.addEventListener('pointerenter', into, quiet); button.addEventListener('pointermove', move, quiet);
  return { wake, end: () => { cancelAnimationFrame(frame); size.disconnect(); eye.disconnect(); button.removeEventListener('pointerdown', down); button.removeEventListener('pointerenter', into); button.removeEventListener('pointermove', move); svg.remove(); delete button.dataset.copo; button.removeAttribute('data-pronto'); } };
}

/** Dá água à entrada e acompanha o formulário quando ele muda. */
export function entrada(root: HTMLElement) {
  const vivos = new Map<HTMLElement, { wake(): void; end(): void }>();
  const nivel = () => { const all = [...root.querySelectorAll<HTMLInputElement>('form :is(input, textarea)[required]')]; return cheio(all.filter((k) => k.validity.valid).length, all.length); };
  const look = () => {
    for (const [el, k] of vivos) if (!el.isConnected) { k.end(); vivos.delete(el); }
    const box = root.querySelector<HTMLElement>('.en-modo'); if (box && !vivos.has(box)) vivos.set(box, { wake() {}, end: escolha(box) });
    const yes = root.querySelector<HTMLButtonElement>('.x-entra > button'); if (yes && !vivos.has(yes)) vivos.set(yes, enche(yes, nivel));
    for (const b of root.querySelectorAll<HTMLButtonElement>('.x-alternativas button:is(:only-child, :first-child:nth-last-child(3))')) if (!vivos.has(b)) { const wet = () => (b.matches(':hover, :focus-visible, :active') ? 1 : .34), k = enche(b, wet); for (const e of ['pointerleave', 'focus', 'blur', 'pointerup', 'pointercancel']) b.addEventListener(e, k.wake, quiet); vivos.set(b, k); }
    for (const k of vivos.values()) k.wake();
  };
  // Um campo muda de certo para errado sem mexer na página: ouve-se o que se escreve, e a página quando os campos trocam.
  let next = 0; const soon = () => { cancelAnimationFrame(next); next = requestAnimationFrame(look); }, eye = new MutationObserver((list) => { if (list.some((m) => !(m.target as Element).closest?.('[data-agua], .en-onda'))) soon(); });
  eye.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['required', 'value', 'data-lado'] }); root.addEventListener('input', soon, quiet); root.addEventListener('change', soon, quiet); look();
  return () => { cancelAnimationFrame(next); eye.disconnect(); root.removeEventListener('input', soon); root.removeEventListener('change', soon); for (const k of vivos.values()) k.end(); vivos.clear(); };
}
