// Escolher um pedaço de um vídeo ou de um som: uma só barra com duas pontas. As pontas esticam como borracha e, perto uma da outra, são uma só.
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { t } from '../../lib/i18n';
import { still } from '../../ui/motion';
import { feel } from '../../lib/touch';
import { span } from '../../lib/util';
import { rubber, spring } from '../../ui/motor/spring';
import { INK } from '../ink';
import './corte.css';

const W = 60, H = 36, LINE = 4, BARS = 44;
const say = (n: number, len: number) => (len < 60 ? `${n.toFixed(1).replace('.', ',')} s` : span(n));
/** A forma: dois comprimidos e o que os liga, mais grosso quanto mais perto estão. */
export function forma(a: number, b: number): string {
  const r = H / 2, x0 = a - W / 2, x3 = b + W / 2, p = a + W / 2 - r, q = b - W / 2 + r, free = b - a - W, k = Math.max(0, Math.min(1, (free - 8) / 28)), half = (H / 2) * (1 - k) + (LINE / 2) * k, up = r - half, down = r + half, reach = Math.min(34, (q - p) / 2), m = p + reach, n = q - reach;
  return `M${x0 + r} 0H${p}C${p + reach * 0.6} 0 ${m - reach * 0.45} ${up} ${m} ${up}H${n}C${n + reach * 0.45} ${up} ${q - reach * 0.6} 0 ${q} 0H${x3 - r}A${r} ${r} 0 0 1 ${x3 - r} ${H}H${q}C${q - reach * 0.6} ${H} ${n + reach * 0.45} ${down} ${n} ${down}H${m}C${m - reach * 0.45} ${down} ${p + reach * 0.6} ${H} ${p} ${H}H${x0 + r}A${r} ${r} 0 0 1 ${x0 + r} 0Z`;
}
export function Corte({ len, from, to, least = 0.5, som, onChange }: { len: number; from: number; to: number; least?: number; /** De onde se ouve, para se ver onde há som. Sem isto, a barra fica lisa. */ som?: Blob | string | undefined; onChange: (from: number, to: number) => void }) {
  const box = useRef<HTMLDivElement>(null), [room, setRoom] = useState(320), [bars, setBars] = useState<number[]>(), [pull, setPull] = useState(0), back = useRef(spring(0, setPull, { stiff: 320, damp: 26 })), grip = useRef<{ kind: 'a' | 'b' | 'meio'; x: number; from: number; to: number } | undefined>(undefined);
  useLayoutEffect(() => { const el = box.current!, read = () => setRoom(el.clientWidth || 320); read(); if (typeof ResizeObserver === 'undefined') return; const eye = new ResizeObserver(read); eye.observe(el); return () => eye.disconnect(); }, []);
  useEffect(() => { let live = true; setBars(undefined); if (som) void import('../../lib/waveform').then((m) => m.loudness(som, BARS)).then((l) => { if (live) setBars(l); }, () => {}); return () => { live = false; }; }, [som]);
  const px = (n: number) => W / 2 + (n / len) * (room - W), secs = (d: number) => (d / Math.max(1, room - W)) * len, round = (n: number) => Math.round(n * 10) / 10;
  // Passar de uma das pontas do ficheiro estica a barra; ao largar, volta.
  let a = px(from) + Math.min(0, pull), b = px(to) + Math.max(0, pull); const near = b - a < W + 8; if (near) { const c = Math.max(W + 4, Math.min(room - W - 4, (a + b) / 2)); a = c - W / 2 - 4; b = c + W / 2 + 4; }
  const put = (x: number, y: number) => { const f = round(Math.max(0, x)), g = round(Math.min(len, y)); if (f === from && g === to) return; if ((f === 0 && from > 0) || (g >= round(len) && to < len)) feel('limite'); onChange(f, g); };
  const first = (v: number) => put(Math.min(v, to - least), to), last = (v: number) => put(from, Math.max(v, from + least));
  const down = (e: PointerEvent<HTMLDivElement>) => { if (!e.isPrimary || e.button) return; const x = e.clientX - box.current!.getBoundingClientRect().left, whole = from <= 0 && to >= len - 0.05, kind = !near && !whole && x > a + W / 2 && x < b - W / 2 ? 'meio' : Math.abs(x - a) < Math.abs(x - b) ? 'a' : 'b'; e.currentTarget.setPointerCapture(e.pointerId); back.current.set(0); grip.current = { kind, x, from, to }; feel('agarra'); if (kind !== 'meio') box.current!.querySelectorAll('input')[kind === 'a' ? 0 : 1]!.focus({ preventScroll: true }); e.preventDefault(); };
  const move = (e: PointerEvent<HTMLDivElement>) => { const g = grip.current; if (!g) return; const d = secs(e.clientX - box.current!.getBoundingClientRect().left - g.x); const out = g.kind !== 'b' && g.from + d < 0 ? g.from + d : g.kind !== 'a' && g.to + d > len ? g.to + d - len : 0; back.current.set(still() ? 0 : rubber((out / len) * (room - W), 18)); if (g.kind === 'a') first(g.from + d); else if (g.kind === 'b') last(g.to + d); else { const k = Math.max(-g.from, Math.min(len - g.to, d)); put(g.from + k, g.to + k); } };
  const end = () => { grip.current = undefined; if (back.current.at) back.current.to(0); };
  // Page Up e Page Down andam um segundo de cada vez; as setas ficam para o acerto fino.
  const page = (set: (v: number) => void, v: number) => (e: KeyboardEvent) => { const by = e.key === 'PageUp' ? 1 : e.key === 'PageDown' ? -1 : 0; if (by) { e.preventDefault(); set(v + by); } };
  const cut = from > 0.05 || to < len - 0.05;
  return <div className="ct" style={INK}>
    <div className="ct-topo"><span>{t('Ficam {n}', { n: say(to - from, len) })}</span>{cut && <button type="button" onClick={() => onChange(0, len)}>{t('Usar tudo')}</button>}</div>
    {bars && <div className="ct-som" aria-hidden="true">{bars.map((h, i) => { const at = ((i + 0.5) / BARS) * len; return <i key={i} data-dentro={(at >= from && at <= to) || undefined} style={{ height: `${h}%` }} />; })}</div>}
    <div ref={box} className="ct-barra" role="group" aria-label={t('Pedaço escolhido')} onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
      <i className="ct-linha" aria-hidden="true" />
      <input type="range" aria-label={t('Início')} aria-valuetext={say(from, len)} min={0} max={len} step={0.1} value={from} onChange={(e) => first(Number(e.target.value))} onKeyDown={page(first, from)} /><input type="range" aria-label={t('Fim')} aria-valuetext={say(to, len)} min={0} max={len} step={0.1} value={to} onChange={(e) => last(Number(e.target.value))} onKeyDown={page(last, to)} />
      <svg width={room} height={H} aria-hidden="true"><path d={forma(a, b)} /></svg>
      <span aria-hidden="true" data-ponta style={{ left: a }}>{say(from, len)}</span><span aria-hidden="true" data-ponta style={{ left: b }}>{say(to, len)}</span>
    </div>
  </div>;
}
