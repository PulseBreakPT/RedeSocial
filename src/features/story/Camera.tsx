// A câmara das histórias, em ecrã inteiro. Tocar fotografa, manter grava, e os modos ficam do lado esquerdo.
import { Camera as CameraIcon, GalleryVerticalEnd, Grid3x3, Hand, History, ImagePlus, Infinity as Loop, LayoutGrid, Lock, PictureInPicture, RefreshCw, Timer, Trash2, Type, Undo2, X, Zap, ZapOff, type LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode, type SyntheticEvent } from 'react';
import type { Frame } from '../../../core/types';
import { locale, t } from '../../lib/i18n';
import { camera, canRecord, FILTERS, filterCss, pick, record } from '../../lib/media';
import { calm, span } from '../../lib/util';
import { Icon } from '../../ui/controls';
import { ask } from '../../ui/ask';
import { toast } from '../../ui/toast';
import { memo } from './kinds';
import { cover, firstFrame } from './looks';
import { feel } from '../../lib/touch';

/** O que sai da câmara ou da galeria. `inset` é a segunda fotografia do modo duplo. */
export interface Shot { file: File; w: number; h: number; dur?: number; filter?: string; frame?: Frame; inset?: Pick<Shot, 'file' | 'w' | 'h'> }
type Mode = 'normal' | 'vaivem' | 'mosaico' | 'cabine' | 'livre' | 'duplo';
/** A câmara abre como ficou da última vez. */
const kept = memo('camara', { front: true, lines: false, delay: 0, flash: false });
const MODES: [Mode, string, LucideIcon, string][] = [['vaivem', 'Vaivém', Loop, 'Um instante que vai e volta'], ['mosaico', 'Mosaico', LayoutGrid, 'Juntas várias fotografias numa só'], ['cabine', 'Cabine', GalleryVerticalEnd, 'Quatro poses seguidas, como nas cabines de fotografia'], ['livre', 'Mãos livres', Hand, 'Tocas para começar e tocas para parar'], ['duplo', 'Duplo', PictureInPicture, 'Primeiro o que vês, depois a tua cara']];
/** Colunas e linhas de cada grelha do mosaico. */
const GRIDS: [number, number][] = [[1, 2], [2, 1], [1, 3], [2, 2], [2, 3]];
const W = 1080, H = 1920, LONG = 60;
/** Quanto se desliza para o lado, a gravar, até o botão ficar preso e o dedo poder descansar. */
const HOLD = 92;
const blobOf = (cv: HTMLCanvasElement, name = 'historia.jpg') => new Promise<File>((ok, no) => cv.toBlob((b) => (b ? ok(new File([b], name, { type: 'image/jpeg' })) : no(new Error(t('Não deu para guardar a fotografia. Tira outra, por favor.')))), 'image/jpeg', 0.92));
/** Copia o centro da imagem para um retângulo, sem a deformar. */
function fill(c: CanvasRenderingContext2D, el: CanvasImageSource, w: number, h: number, x: number, y: number, bw: number, bh: number, zoom = 1, flip = false) {
  const k = Math.max(bw / w, bh / h) * zoom, sw = bw / k, sh = bh / k; c.save(); c.beginPath(); c.rect(x, y, bw, bh); c.clip(); if (flip) { c.translate(x * 2 + bw, 0); c.scale(-1, 1); } c.drawImage(el, (w - sw) / 2, (h - sh) / 2, sw, sh, x, y, bw, bh); c.restore();
}
const canvas = (w: number, h: number) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; };
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/** Lê só os metadados; o ficheiro original permanece disponível para o editor. */
export async function galleryVideo(f: File, signal?: AbortSignal): Promise<Shot> {
  const v = document.createElement('video'), url = URL.createObjectURL(f);
  let timer: ReturnType<typeof setTimeout> | undefined, abort: (() => void) | undefined;
  try {
    v.preload = 'metadata';
    await new Promise<void>((ok, no) => {
      abort = () => no(new Error());
      v.onloadedmetadata = () => ok(); v.onerror = v.onabort = abort;
      if (signal?.aborted) return abort();
      signal?.addEventListener('abort', abort, { once: true });
      timer = setTimeout(() => no(new Error()), 20_000); v.src = url;
    });
    return { file: f, w: v.videoWidth, h: v.videoHeight, ...(Number.isFinite(v.duration) && { dur: v.duration }) };
  } finally {
    clearTimeout(timer); if (abort) signal?.removeEventListener('abort', abort); v.onloadedmetadata = v.onerror = v.onabort = null;
    try { v.removeAttribute('src'); v.load(); } catch { /* a leitura já foi interrompida */ }
    URL.revokeObjectURL(url);
  }
}

export default function Camera({ onShot, onWrite, onClose, draft: saved, preview, onDraft, onDrop }: { onShot: (s: Shot) => void; onWrite: () => void; onClose: () => void; draft: boolean; /** O rascunho em ponto pequeno. */ preview?: ReactNode; onDraft: () => void; onDrop?: () => void }) {
  const view = useRef<HTMLVideoElement>(null), board = useRef<HTMLCanvasElement>(null), stream = useRef<MediaStream>(undefined), run = useRef<{ stop: () => Promise<File>; at: number }>(undefined), alive = useRef(true), galleryRead = useRef<AbortController>(undefined);
  const [had] = useState(kept.get), [front, setFront] = useState(had.front), [aim, setAim] = useState<{ x: number; y: number; n: number }>(), [error, setError] = useState(''), [ready, setReady] = useState(false), [mode, setMode] = useState<Mode>('normal'), [flash, setFlash] = useState(had.flash), [torch, setTorch] = useState(false), [delay, setDelay] = useState(had.delay), [lines, setLines] = useState(had.lines), [filter, setFilter] = useState(''), [zoom, setZoom] = useState(1), [left, setLeft] = useState(0), [on, setOn] = useState(false), [secs, setSecs] = useState(0), [white, setWhite] = useState(false), [work, setWork] = useState(''), [grid, setGrid] = useState(0), [tiles, setTiles] = useState<HTMLCanvasElement[]>([]), [first, setFirst] = useState<{ shot: Shot; url: string }>(), [shape, setShape] = useState(W / H), [tries, setTries] = useState(0), [draft, setDraft] = useState(saved), [pull, setPull] = useState(0), [free, setFree] = useState(false);
  // A 1× vê-se tudo o que a câmara vê: ao alto enche a tela, deitada cabe inteira. O zoom conta a partir daí.
  const base = firstFrame({ w: shape, h: 1 }).size, wide = shape >= 0.8, back = useRef<HTMLVideoElement>(null), measure = (e: SyntheticEvent<HTMLVideoElement>) => { const { videoWidth: w, videoHeight: h } = e.currentTarget; if (w && h) setShape(w / h); };
  const live = useRef({ zoom, front, filter }); live.current = { zoom, front, filter };
  // Na cabine e no mosaico, a tela é uma grelha desenhada à mão.
  const tiled = mode === 'mosaico' || mode === 'cabine';
  useEffect(() => kept.set({ front, lines, delay, flash }), [front, lines, delay, flash]);
  useEffect(() => { alive.current = true; return () => { alive.current = false; galleryRead.current?.abort(); }; }, []);
  useEffect(() => {
    let here = true; setReady(false); setError(''); setTorch(false); setZoom(1);
    if (!navigator.mediaDevices?.getUserMedia) { setError(t('Este navegador não nos deixa usar a câmara. Podes escolher da galeria.')); return; }
    // As medidas pedem-se sempre deitadas: é o telemóvel que roda a imagem. Pedidas ao alto, o navegador corta-a, e parece zoom.
    const video = { facingMode: front ? 'user' : 'environment', width: { ideal: H }, height: { ideal: W }, resizeMode: { ideal: 'none' } } as MediaTrackConstraints;
    // Sem microfone ainda se fotografa: só se desiste quando nem a câmara abre.
    void camera({ video, audio: canRecord() }).catch(() => camera({ video })).then((m) => {
      if (!here) return m.getTracks().forEach((k) => k.stop()); stream.current = m; const v = view.current; if (v) { v.srcObject = m; void v.play().catch(() => {}); }
      const track = m.getVideoTracks()[0], can = track?.getCapabilities?.() as { torch?: boolean; zoom?: { min: number; max: number } } | undefined, now = (track?.getSettings() as { zoom?: number } | undefined)?.zoom;
      if (can?.zoom && now !== undefined && now !== 1 && can.zoom.min <= 1 && can.zoom.max >= 1) void track!.applyConstraints({ advanced: [{ zoom: 1 } as MediaTrackConstraintSet] }).catch(() => {});
      setTorch(!!can?.torch); setReady(true);
    }, (e: Error) => here && setError(e.message));
    return () => { here = false; void run.current?.stop(); run.current = undefined; stream.current?.getTracks().forEach((k) => k.stop()); stream.current = undefined; };
  }, [front, tries]);
  useEffect(() => { const v = back.current; if (v && ready && stream.current) { v.srcObject = stream.current; void v.play().catch(() => {}); } }, [ready, wide, mode]);
  // O mosaico desenha-se à mão: as fotografias já tiradas e, na casa seguinte, a câmara.
  const [cols, rows] = GRIDS[mode === 'cabine' ? 3 : grid]!, cells = cols * rows, cell = useCallback((i: number) => { const bw = W / cols, bh = H / rows; return [(i % cols) * bw, Math.floor(i / cols) * bh, bw, bh] as const; }, [cols, rows]);
  useEffect(() => {
    if (!tiled) return; let id = 0; const cv = board.current!, c = cv.getContext('2d')!; cv.width = W / 2; cv.height = H / 2; c.scale(0.5, 0.5);
    const draw = () => { c.fillStyle = '#14171f'; c.fillRect(0, 0, W, H); tiles.forEach((k, i) => { const [x, y, w, h] = cell(i); c.drawImage(k, x, y, w, h); }); const v = view.current; if (v?.videoWidth && tiles.length < cells) { c.save(); if ('filter' in c) c.filter = filterCss(live.current.filter); fill(c, v, v.videoWidth, v.videoHeight, ...cell(tiles.length), live.current.zoom, live.current.front); c.restore(); } c.strokeStyle = '#ffffff66'; c.lineWidth = 4; for (let i = 1; i < cols; i++) c.strokeRect((W / cols) * i, -9, 0, H + 18); for (let i = 1; i < rows; i++) c.strokeRect(-9, (H / rows) * i, W + 18, 0); id = requestAnimationFrame(draw); };
    draw(); return () => cancelAnimationFrame(id);
  }, [tiled, tiles, cell, cells, cols, rows]);

  const still = (w = W, h = H, zoom = live.current.zoom) => { const v = view.current!, cv = canvas(w, h); fill(cv.getContext('2d')!, v, v.videoWidth, v.videoHeight, 0, 0, w, h, zoom, front); return cv; };
  /** O que está na tela. Deitada, guarda-se inteira e é a moldura que leva o zoom; `max` limita o lado maior e `bake` corta já. */
  const snap = (max = H, bake = false) => {
    const v = view.current!, w = wide ? v.videoWidth : W, h = wide ? v.videoHeight : H, k = Math.min(1, max / Math.max(w, h)), even = (n: number) => Math.round((n * k) / 2) * 2, cv = still(even(w), even(h), wide && !bake ? 1 : zoom);
    return { cv, w: cv.width, h: cv.height, frame: { x: 0.5, y: 0.5, size: wide && !bake ? zoom : 1, turn: 0 } };
  };
  const lit = async <T,>(job: () => T | Promise<T>) => { const track = stream.current?.getVideoTracks()[0]; if (!flash) return job(); if (front || !torch) { setWhite(true); await wait(260); } else await track?.applyConstraints({ advanced: [{ torch: true } as MediaTrackConstraintSet] }).catch(() => {}); try { return await job(); } finally { setWhite(false); if (!front && torch) void track?.applyConstraints({ advanced: [{ torch: false } as MediaTrackConstraintSet] }).catch(() => {}); } };
  const count = async () => { for (let n = delay; n > 0; n--) { setLeft(n); feel('passo'); await wait(1000); if (!alive.current) return false; } setLeft(0); return !!view.current?.videoWidth; };
  const look = () => (filter ? { filter } : {});
  const photo = async () => {
    if (!ready || on || work || left || !await count()) return; feel('limite');
    if (mode === 'mosaico') { const [, , w, h] = cell(tiles.length), next = [...tiles, await lit(() => { const cv = still(w, h); if (!filter) return cv; const out = canvas(w, h), c = out.getContext('2d')!; if ('filter' in c) c.filter = filterCss(filter); c.drawImage(cv, 0, 0); return out; })]; setTiles(next); if (next.length === cells) void finish(next); return; }
    if (mode === 'vaivem') return void bounce(); if (mode === 'cabine') return void booth();
    const { cv, ...rest } = await lit(() => snap(H, !!first)), shot = { file: await blobOf(cv), ...rest }; if (!alive.current) return;
    if (mode === 'duplo' && !first) { setFirst({ shot, url: URL.createObjectURL(shot.file) }); setFront(!front); return; }
    if (first) { setTimeout(() => URL.revokeObjectURL(first.url), 1000); return onShot({ ...first.shot, inset: shot, ...look() }); }
    onShot({ ...shot, ...look() });
  };
  const finish = async (all: HTMLCanvasElement[]) => { const cv = canvas(W, H), c = cv.getContext('2d')!; all.forEach((k, i) => { const [x, y, w, h] = cell(i); c.drawImage(k, x, y, w, h); }); c.fillStyle = '#ffffff'; for (let i = 1; i < cols; i++) c.fillRect((W / cols) * i - 4, 0, 8, H); for (let i = 1; i < rows; i++) c.fillRect(0, (H / rows) * i - 4, W, 8); onShot({ file: await blobOf(cv), w: W, h: H, frame: { x: 0.5, y: 0.5, size: 1, turn: 0 } }); };
  /** Cabine: quatro poses com contagem pelo meio, numa folha branca com a data por baixo. */
  const booth = async () => {
    const all: HTMLCanvasElement[] = [], [, , w, h] = cell(0); setTiles([]); setWork(t('Põe-te a jeito'));
    for (let i = 0; i < 4; i++) {
      for (let n = i ? 2 : 3; n > 0; n--) { setLeft(n); feel('passo'); await wait(750); if (!alive.current) return; } setLeft(0); if (!view.current?.videoWidth) break;
      const cv = still(w, h), out = canvas(w, h), c = out.getContext('2d')!; if ('filter' in c) c.filter = filterCss(filter); c.drawImage(cv, 0, 0); all.push(out); setTiles([...all]); setWhite(true); feel('agarra'); await wait(140); setWhite(false);
    }
    setWork(''); if (!alive.current || all.length < 4) return setTiles([]); const cv = canvas(W, H), c = cv.getContext('2d')!, gap = 44, foot = 210, bw = (W - gap * 3) / 2, bh = (H - gap * 3 - foot) / 2; c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H);
    all.forEach((k, i) => fill(c, k, k.width, k.height, gap + (i % 2) * (bw + gap), gap + Math.floor(i / 2) * (bh + gap), bw, bh)); c.fillStyle = '#14171f'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = "800 62px Manrope, system-ui, sans-serif"; c.fillText(new Date().toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }), W / 2, H - foot / 2 - 8); setTiles([]);
    onShot({ file: await blobOf(cv, 'cabine.jpg'), w: W, h: H, frame: { x: 0.5, y: 0.5, size: 1, turn: 0 } });
  };
  /** Tocar foca nesse ponto, onde a câmara o permite; no mosaico, tira a fotografia dessa casa. */
  const touch = (e: PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; if (mode === 'mosaico') { const i = Math.floor(y * rows) * cols + Math.floor(x * cols); if (tiles[i] && !work) { setTiles(tiles.filter((_, n) => n !== i)); feel('toque'); } return; }
    const track = stream.current?.getVideoTracks()[0], can = track?.getCapabilities?.() as { focusMode?: string[]; exposureMode?: string[] } | undefined; if (!can?.focusMode?.some((k) => k === 'single-shot' || k === 'continuous')) return; setAim({ x, y, n: Date.now() });
    void track!.applyConstraints({ advanced: [{ pointsOfInterest: [{ x: front ? 1 - x : x, y }], focusMode: can.focusMode.includes('single-shot') ? 'single-shot' : 'continuous' } as MediaTrackConstraintSet] }).catch(() => {});
  };
  const start = () => { const m = stream.current; if (!ready || run.current || work || !m?.active || !canRecord()) return; run.current = { ...record(m, 'video'), at: Date.now() }; setSecs(0); setOn(true); feel('agarra'); if (flash && torch) void m.getVideoTracks()[0]?.applyConstraints({ advanced: [{ torch: true } as MediaTrackConstraintSet] }).catch(() => {}); };
  const stop = async () => { const r = run.current, v = view.current!; if (!r) return; run.current = undefined; setOn(false); setPull(0); setFree(false); const w = v.videoWidth, h = v.videoHeight, dur = (Date.now() - r.at) / 1000, file = await r.stop(); if (alive.current && file.size) onShot({ file, w, h, dur, frame: { x: 0.5, y: 0.5, size: firstFrame({ w, h }).size * zoom, turn: 0, ...(front && { flip: true }) }, ...look() }); };
  useEffect(() => { if (!on) return; const k = setInterval(() => { const n = (Date.now() - (run.current?.at ?? Date.now())) / 1000; setSecs(n); if (n >= LONG) void stop(); }, 100); return () => clearInterval(k); }, [on]);
  /** Vaivém: vinte imagens seguidas, para a frente e para trás, gravadas num vídeo curto sem som. */
  const bounce = async () => {
    if (!canRecord()) return toast(t('Este navegador não grava vídeo, mas podes tirar fotografias.')); setWork(t('Não pares de mexer')); const shots: HTMLCanvasElement[] = [], { w, h, frame } = snap(960);
    for (let i = 0; i < 20 && alive.current; i++) { shots.push(snap(960).cv); setSecs((i / 20) * LONG); await wait(55); } if (!alive.current) return; setWork(t('A preparar…')); setSecs(0);
    const cv = canvas(w, h), c = cv.getContext('2d')!, order = [...shots, ...shots.slice(1, -1).reverse()], rec = record(cv.captureStream(30), 'video'); for (let i = 0; i < order.length * 3 && alive.current; i++) { c.drawImage(order[i % order.length]!, 0, 0, w, h); await wait(38); }
    const file = await rec.stop(); setWork(''); if (alive.current) onShot({ file, w, h, dur: (order.length * 3 * 38) / 1000, frame, ...look() });
  };
  const gallery = async () => {
    const [f] = await pick(tiled ? 'image/*' : 'image/*,video/*'); if (!f || !alive.current) return;
    galleryRead.current?.abort();
    const reading = galleryRead.current = new AbortController();
    try {
      if (f.type.startsWith('video/')) { const shot = await galleryVideo(f, reading.signal); if (alive.current && !reading.signal.aborted) onShot(shot); return; }
      const b = await createImageBitmap(f); if (!alive.current || reading.signal.aborted) return b.close(); if (!tiled) { onShot({ file: f, w: b.width, h: b.height }); return b.close(); }
      const [, , w, h] = cell(tiles.length), cv = canvas(w, h); fill(cv.getContext('2d')!, b, b.width, b.height, 0, 0, w, h); b.close(); const next = [...tiles, cv]; setTiles(next); if (next.length === cells) await finish(next);
    } catch { if (alive.current && !reading.signal.aborted) toast(t('Não deu para abrir esse ficheiro.')); } finally { if (galleryRead.current === reading) galleryRead.current = undefined; }
  };
  const show = (el: HTMLElement) => el.scrollIntoView?.({ inline: 'center', block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
  const choose = (m: Mode) => { setMode(mode === m ? 'normal' : m); setTiles([]); if (first) { URL.revokeObjectURL(first.url); setFirst(undefined); } };

  // ---------- gestos na imagem: dois dedos aproximam, dois toques trocam de câmara, deslizar muda o filtro ----------
  const pts = useRef(new Map<number, { x: number; y: number }>()), grip = useRef({ d: 0, zoom: 1, x: 0, y: 0, tap: 0, moved: false });
  const far = () => { const [a, b] = [...pts.current.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; }, limit = (z: number) => Math.min(6, Math.max(1, z)), turn = (d: number) => { const i = FILTERS.findIndex(([k]) => k === filter); setFilter(FILTERS[(i + d + FILTERS.length) % FILTERS.length]![0]); feel('passo'); };
  const pad = {
    onPointerDown: (e: PointerEvent) => { pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.current.size === 1) Object.assign(grip.current, { x: e.clientX, y: e.clientY, moved: false }); else Object.assign(grip.current, { d: far(), zoom, moved: true }); },
    onPointerMove: (e: PointerEvent) => { if (!pts.current.has(e.pointerId)) return; pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.current.size === 2 && grip.current.d) setZoom(limit(grip.current.zoom * (far() / grip.current.d))); },
    onPointerUp: (e: PointerEvent) => { const b = grip.current, dx = e.clientX - b.x, dy = e.clientY - b.y; pts.current.delete(e.pointerId); if (b.moved) return; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) turn(dx < 0 ? 1 : -1); else if (dy > 110 && !on) onClose(); else if (dy < -90 && !on) void gallery(); else if (Math.hypot(dx, dy) < 10) { if (Date.now() - b.tap < 320 && !on) { setFront(!front); b.tap = 0; } else { b.tap = Date.now(); if (!on) touch(e); } } },
    onPointerCancel: (e: PointerEvent) => { pts.current.delete(e.pointerId); },
    onWheel: (e: React.WheelEvent) => setZoom(limit(zoom * (1 - e.deltaY / 600))),
  };
  // ---------- o botão: um toque fotografa, manter grava, e subir o dedo enquanto grava aproxima ----------
  // Deslizar para o lado prende a gravação: larga-se o dedo e ela continua, até se tocar para parar.
  const press = useRef<{ timer?: ReturnType<typeof setTimeout>; held: boolean; /** O toque que prendeu também acaba num clique, e esse não conta. */ skip?: boolean; x: number; y: number; zoom: number }>({ held: false, x: 0, y: 0, zoom: 1 });
  const shutter = {
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); press.current = { held: false, x: e.clientX, y: e.clientY, zoom }; if (mode === 'normal' && !on) press.current.timer = setTimeout(() => { press.current.held = true; start(); }, 280); },
    onPointerMove: (e: PointerEvent) => { const p = press.current; if (!p.held || !on) return; const aside = Math.min(1, Math.max(0, p.x - e.clientX) / HOLD); if (aside >= 1) { p.held = false; p.skip = true; setFree(true); setPull(0); feel('agarra'); return; } setPull(aside); if (aside < 0.3) setZoom(limit(p.zoom + Math.max(0, p.y - e.clientY - 30) / 90)); },
    onPointerUp: () => { clearTimeout(press.current.timer); if (press.current.held) void stop(); },
    onPointerCancel: () => { clearTimeout(press.current.timer); if (press.current.held) void stop(); },
    // O teclado e os leitores de ecrã chegam por aqui, tal como o toque curto.
    onClick: () => { if (press.current.skip) { press.current.skip = false; return; } if (press.current.held) { press.current.held = false; return; } if (mode === 'livre' || on) { if (on) void stop(); else void count().then((ok) => ok && start()); return; } void photo(); },
  };
  const at = FILTERS.findIndex(([k]) => k === filter), busy = on || !!work || left > 0, dials = useRef<HTMLDivElement>(null), rest = useRef<ReturnType<typeof setTimeout>>(undefined);
  // O zoom com o polegar: tocar salta para uma medida, arrastar por cima vai a qualquer outra.
  const stops = wide && !tiled && !first ? [1, cover(shape)] : [1, 2, 4], here = stops.findLastIndex((z) => zoom >= z - 0.05), said = (z: number) => z.toLocaleString(locale, { maximumFractionDigits: 1 }), slide = useRef({ x: 0, zoom: 1, far: false }), dial = {
    onPointerDown: (e: PointerEvent) => { slide.current = { x: e.clientX, zoom, far: false }; },
    onPointerMove: (e: PointerEvent<HTMLElement>) => { const s = slide.current, dx = e.clientX - s.x; if (!e.buttons || (!s.far && Math.abs(dx) < 8)) return; if (!s.far) { s.far = true; e.currentTarget.setPointerCapture(e.pointerId); } const z = limit(s.zoom * 2 ** (dx / 80)); if (stops.some((k) => (k - zoom) * (k - z) < 0)) feel('passo'); setZoom(z); },
    onClickCapture: (e: React.MouseEvent) => { if (slide.current.far) { slide.current.far = false; e.stopPropagation(); } },
  };
  const discard = async () => { if (await ask({ title: t('Deitar fora este rascunho?'), yes: t('Deitar fora'), danger: true })) { setDraft(false); onDrop?.(); } };
  useEffect(() => { dials.current?.scrollTo({ left: at * 68, behavior: calm() ? 'auto' : 'smooth' }); }, [at]);
  return (
    <>
      <div className="h-quadro"><div className="h-tela h-camara" data-frente={front || undefined}>
        {first ? <><img src={first.url} alt="" className="h-primeira h-tras" /><img src={first.url} alt="" className="h-primeira" style={{ transform: `scale(${first.shot.frame!.size})` }} /></> : wide && !tiled && !error && <video ref={back} aria-hidden autoPlay muted playsInline className="h-visor h-tras" style={front ? { scale: '-1 1' } : undefined} />}
        <video ref={view} autoPlay muted playsInline aria-label={t('Imagem da câmara')} className="h-visor" data-canto={!!first || undefined} hidden={tiled || !!error} onLoadedMetadata={measure} onResize={measure} style={{ filter: filterCss(filter), transform: `scale(${front ? -1 : 1}, 1) scale(${first ? 1 : base * zoom})`, ...(first && wide && { aspectRatio: shape }) }} />
        <canvas ref={board} className="h-visor" hidden={!tiled || !!error} />
        {!error && <div className="h-toque" {...pad} />}
        {lines && <span aria-hidden className="h-regra" />}{aim && <span key={aim.n} aria-hidden className="h-mira" style={{ left: `${aim.x * 100}%`, top: `${aim.y * 100}%` }} />}{white && <span aria-hidden className="h-clarao" />}
        {!ready && !error && <p className="h-liga" role="status">{t('A ligar a câmara…')}</p>}
        {error && <div className="h-aviso"><strong>{t('Sem câmara')}</strong><p>{error}</p><span className="h-linha"><button type="button" className="h-pilula" onClick={() => void gallery()}><Icon as={ImagePlus} size={18} />{t('Escolher da galeria')}</button><button type="button" className="h-pilula" data-forte onClick={onWrite}><Icon as={Type} size={18} />{t('Escrever')}</button></span>{navigator.mediaDevices && <button type="button" className="h-fio" onClick={() => setTries(tries + 1)}>{t('Tentar outra vez')}</button>}</div>}
        {left > 0 && <span className="h-contagem" role="status" key={left}>{left}</span>}
        <div className="h-barra">
          <button type="button" className="h-b" aria-label={t('Fechar')} onClick={onClose}><Icon as={X} size={26} /></button>
          {on ? <span className="h-gravar" role="status"><i />{span(secs)}</span> : work ? <span className="h-gravar" role="status">{work}</span> : null}
          <span className="h-opcoes-cam"><button type="button" className="h-b" aria-label={t('Flash')} aria-pressed={flash} disabled={busy} onClick={() => setFlash(!flash)}><Icon as={flash ? Zap : ZapOff} size={22} filled={flash} /></button>
          <button type="button" className="h-b" aria-label={delay ? t('Temporizador: {n} segundos', { n: delay }) : t('Temporizador')} aria-pressed={!!delay} disabled={busy} onClick={() => setDelay(delay === 0 ? 3 : delay === 3 ? 10 : 0)}>{delay ? <b>{delay}s</b> : <Icon as={Timer} size={22} />}</button>
          <button type="button" className="h-b" aria-label={t('Linhas')} aria-pressed={lines} disabled={busy} onClick={() => setLines(!lines)}><Icon as={Grid3x3} size={22} /></button></span>
        </div>
        <div className="h-disparo">
          {!busy && mode !== 'normal' && !error && <p className="h-dica">{mode === 'duplo' && first ? t('Agora tu') : mode === 'mosaico' && tiles.length ? t('{a} de {b}. Não gostas de uma? Toca nela para a tirares.', { a: tiles.length, b: cells }) : t(MODES.find(([k]) => k === mode)![3])}</p>}
          {mode === 'mosaico' && !tiles.length && <div className="h-linha" role="group" aria-label={t('Grelha')}>{GRIDS.map(([a, b], i) => <button key={i} type="button" className="h-grelha" aria-label={t('{a} por {b}', { a, b })} aria-pressed={i === grid} onClick={() => setGrid(i)} style={{ gridTemplateColumns: `repeat(${a}, 1fr)` }}>{Array.from({ length: a * b }, (_, k) => <i key={k} />)}</button>)}</div>}
          {mode === 'mosaico' && !!tiles.length && <div className="h-linha"><button type="button" className="h-pilula" onClick={() => setTiles(tiles.slice(0, -1))}><Icon as={Undo2} size={16} />{t('Tirar a última')}</button><button type="button" className="h-pilula" onClick={() => setTiles([])}><Icon as={Trash2} size={16} />{t('Recomeçar')}</button></div>}
          {!error && (on && !free && mode === 'normal' ? <p className="h-dica">{pull > 0.3 ? t('Mais um pouco para prender') : t('Sobe o dedo para aproximar, desliza para o lado para prender')}</p> : <div className="h-zooms" role="group" aria-label={t('Aproximar')} {...dial}>{stops.map((z, i) => <button key={i} type="button" aria-label={t('Zoom {n}×', { n: said(z) })} aria-pressed={i === here} onClick={() => setZoom(z)}>{i === here ? `${said(zoom)}×` : said(z)}</button>)}</div>)}
          {!error && <div className="h-roda" data-grava={on || undefined}>
            {on && !free && mode === 'normal' && <span aria-hidden className="h-tranca" style={{ '--p': pull } as CSSProperties}><Icon as={Lock} size={20} /></span>}
            <div ref={dials} className="h-filtros" onScroll={(e) => { const el = e.currentTarget; clearTimeout(rest.current); rest.current = setTimeout(() => { const k = FILTERS[Math.round(el.scrollLeft / 68)]?.[0]; if (k !== undefined) setFilter(k); }, 110); }}>{FILTERS.map(([k, name, css]) => <button key={k} type="button" aria-label={t('Filtro {name}', { name: t(name) })} aria-pressed={k === filter} onClick={() => setFilter(k)}><i style={{ filter: css }} /></button>)}</div>
            <button type="button" className="h-botao" data-modo={mode} data-grava={on || undefined} disabled={!ready || !!work || left > 0} aria-label={on ? t('Parar') : mode === 'livre' ? t('Gravar') : t('Fotografar')} {...shutter} style={{ '--feito': Math.min(1, secs / LONG) } as CSSProperties}>{mode === 'vaivem' && <Icon as={Loop} size={30} />}{mode === 'mosaico' && <Icon as={LayoutGrid} size={26} />}{mode === 'cabine' && <Icon as={GalleryVerticalEnd} size={26} />}{mode === 'livre' && !on && <i />}</button>
          </div>}
          {filter && !busy && <p className="h-dica" role="status">{t(FILTERS[at]![1])}</p>}
        </div>
        {!busy && !error && !filter && mode === 'normal' && (draft ? <span className="h-voltar h-rascunho"><button type="button" className="h-pilula" onClick={onDraft}>{preview ?? <Icon as={History} size={18} />}{t('Continuar onde fiquei')}</button><button type="button" className="h-pilula" aria-label={t('Deitar fora o rascunho')} onClick={() => void discard()}><Icon as={Trash2} size={18} /></button></span> : <p className="h-ajuda">{t('Toca para fotografar, mantém o dedo para gravar')}</p>)}
      </div>
      </div>
      <div className="h-pe h-pe-cam" data-vazio={busy || undefined}>
        <button type="button" className="h-b" aria-label={t('Galeria')} disabled={busy} onClick={() => void gallery()}><Icon as={ImagePlus} size={24} /></button>
        <div className="h-modos" role="group" aria-label={t('Modos')}>
          <button type="button" onClick={onWrite}><Icon as={Type} size={18} />{t('Texto')}</button>
          {!error && <><button type="button" aria-pressed={mode === 'normal'} onClick={(e) => { show(e.currentTarget); if (mode !== 'normal') choose(mode); }}><Icon as={CameraIcon} size={18} />{t('Câmara')}</button>
          {MODES.map(([k, name, icon]) => <button key={k} type="button" aria-pressed={mode === k} onClick={(e) => { show(e.currentTarget); choose(k); }}><Icon as={icon} size={18} />{t(name)}</button>)}</>}
        </div>
        <button type="button" className="h-b" aria-label={t('Trocar de câmara')} disabled={busy || !!error} onClick={() => { setFront(!front); setZoom(1); }}><Icon as={RefreshCw} size={24} /></button>
      </div>
    </>
  );
}
