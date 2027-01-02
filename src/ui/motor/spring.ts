// A física do Largo: molas que se podem agarrar a meio, a velocidade do dedo e a medida do que o aparelho aguenta.
import { getPrefs, saving } from '../../lib/prefs';
import { still } from '../motion';

/** As únicas durações e curvas do site. Curto: responder a um toque. Médio: aparecer e sair. Longo: ir de um sítio para outro, sempre abaixo de meio segundo. Mais curto do que isto não se chega a ver. */
export const TIME = { curto: 240, medio: 340, longo: 460 } as const;
export const OUT = 'cubic-bezier(.3,.3,.1,1)', SPRING = 'cubic-bezier(.16,1,.3,1)';
export const between = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Passar do limite custa cada vez mais, e nunca mais do que `room`. */
export const rubber = (over: number, room = 90) => Math.sign(over) * room * (1 - 1 / ((Math.abs(over) * 0.55) / room + 1));

export interface Pull { stiff?: number; damp?: number }
/** Um passo da mola. `v` em unidades por segundo, `dt` em segundos. */
export function tick(x: number, v: number, goal: number, dt: number, { stiff = 220, damp = 29 }: Pull = {}): [x: number, v: number] {
  for (let left = Math.min(dt, 0.064); left > 0; left -= 1 / 240) { const h = Math.min(left, 1 / 240); v += (stiff * (goal - x) - damp * v) * h; x += v * h; }
  return [x, v];
}
/** Mola que se interrompe, inverte e retoma sem saltos: `to` parte sempre de onde está e com a velocidade que leva. */
export function spring(start: number, draw: (x: number) => void, pull?: Pull) {
  let x = start, v = 0, goal = start, frame = 0, last = 0, done: (() => void) | undefined;
  const run = (now: number) => {
    const dt = last ? (now - last) / 1000 : 1 / 60; last = now; [x, v] = tick(x, v, goal, dt, pull);
    const span = Math.max(1, Math.abs(goal - start)), rest = Math.abs(goal - x) < span * 0.002 && Math.abs(v) < span * 0.02;
    if (rest) { x = goal; v = 0; frame = 0; } else frame = requestAnimationFrame(run);
    draw(x); if (rest) { const f = done; done = undefined; f?.(); }
  };
  return {
    get at() { return x; }, get v() { return v; }, get moving() { return frame !== 0; },
    /** Fica exatamente aqui: é o dedo que manda. */ set(n: number) { cancelAnimationFrame(frame); frame = 0; done = undefined; x = start = n; v = 0; draw(n); },
    /** Vai até lá. `speed` em unidades por milésimo, a que o dedo levava. */
    to(n: number, speed?: number, then?: () => void) { goal = n; done = then; if (speed !== undefined) v = speed * 1000; if (still()) { cancelAnimationFrame(frame); frame = 0; x = n; v = 0; draw(n); done = undefined; then?.(); return; } start = x; if (!frame) { last = 0; frame = requestAnimationFrame(run); } },
    /** Pára a meio, para se poder agarrar. */ stop() { cancelAnimationFrame(frame); frame = 0; done = undefined; v = 0; return x; },
  };
}
export type Spring = ReturnType<typeof spring>;

/** Velocidade do dedo nos últimos 90 milésimos, por milésimo. Parar antes de largar conta como parado. */
export function pace() {
  let list: [number, number][] = [];
  return { add(x: number, at: number) { list = [...list.filter(([, t]) => at - t < 90), [x, at]]; }, speed(at = list.at(-1)?.[1] ?? 0) { const near = list.filter(([, t]) => at - t < 90), a = near[0], b = near.at(-1); return !a || !b || b[1] - a[1] < 8 ? 0 : (b[0] - a[0]) / (b[1] - a[1]); } };
}
/** Onde iria parar se se largasse agora, entre os sítios possíveis. */
export const land = (x: number, speed: number, stops: number[]) => { const goal = x + speed * 180; return stops.reduce((a, b) => (Math.abs(b - goal) < Math.abs(a - goal) ? b : a)); };

// ---------- a vez de cada um ----------
let ate = 0;
/** Um menu ou uma janela está a abrir ou a fechar: por instantes, a folga toda é para ele. */
export const ocupa = () => { ate = performance.now() + 120; };
export const ocupado = () => performance.now() < ate;

// ---------- o que o aparelho aguenta ----------
let low = false, bad = 0, good = 0, busy = 0;
/** Desfoques, luz, profundidade e ondas só entram quando há folga para eles. */
export const rich = () => { const want = getPrefs().effects; return want === 'tudo' || (want === 'auto' && !low && !saving()); };
/** Junta uma medida: duas más seguidas aliviam os efeitos, quatro boas voltam a ligá-los. */
export function judge(gaps: number[]) {
  const mid = [...gaps].sort((a, b) => a - b)[gaps.length >> 1] ?? 0; if (mid > 26) { bad++; good = 0; } else { good++; bad = 0; }
  if (bad >= 2) low = true; if (good >= 4) low = false; if (typeof document !== 'undefined') { if (low) document.documentElement.dataset.leve = ''; else delete document.documentElement.dataset.leve; } return low;
}
/** Mede meio segundo enquanto se mexe na página, nunca mais do que uma vez a cada três segundos. */
export function measure() {
  const at = performance.now(); if (document.hidden || at < busy) return; busy = at + 3000; const gaps: number[] = []; let last = 0;
  const run = (now: number) => { if (last && now - last < 500) gaps.push(now - last); last = now; if (now - at < 520) requestAnimationFrame(run); else if (gaps.length > 5 && !document.hidden) judge(gaps); }; requestAnimationFrame(run);
}
