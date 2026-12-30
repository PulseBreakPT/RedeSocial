// Junta vários vídeos e fotografias num só, no aparelho: desenha cada parte numa tela e grava-a com o som. Nada sai daqui antes de se escolher usar.
import { t } from './i18n';
import { filterCss } from './media';

export type Join = 'corte' | 'esbater';
export interface Clip { id: string; file: File; url: string; kind: 'video' | 'foto'; w: number; h: number; /** Quanto dura o original. */ dur: number; from: number; to: number; filter: string; quiet: boolean }
/** Nem todos os navegadores aplicam filtros à tela. Onde não dá, não se mostram. */
export const canFilter = () => { try { return 'filter' in CanvasRenderingContext2D.prototype; } catch { return false; } };
export const canJoin = () => typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype;
export const STILL = 3, LONGEST = 180, FADE = 0.35;
export const lasts = (k: Clip) => k.to - k.from;
/** As contas da tela: a forma do primeiro clipe, até 1080 de lado menor e sempre em números pares. */
export function frame(first: Pick<Clip, 'w' | 'h'>, shape: '' | 'alto' | 'quadrado' | 'deitado') {
  const r = shape === 'alto' ? 9 / 16 : shape === 'quadrado' ? 1 : shape === 'deitado' ? 16 / 9 : Math.min(16 / 9, Math.max(9 / 16, first.w / first.h || 9 / 16)), even = (n: number) => Math.round(n / 2) * 2, small = 720;
  return r < 1 ? { w: small, h: even(small / r) } : { w: even(small * r), h: small };
}
/** O escuro de cada instante, quando as partes se esbatem uma na outra. */
export const dark = (at: number, len: number, first: boolean, last: boolean) => Math.max(first ? 0 : 1 - at / FADE, last ? 0 : 1 - (len - at) / FADE, 0);

const once = (el: HTMLMediaElement, name: string, start: () => void) => new Promise<void>((ok, no) => {
  const k = setTimeout(() => done(new Error(t('Este vídeo está a demorar demasiado a abrir. Tira-o e tenta outra vez.'))), 15_000), good = () => done(), bad = () => done(new Error(t('Não deu para abrir este vídeo.')));
  const done = (e?: Error) => { clearTimeout(k); el.removeEventListener(name, good); el.removeEventListener('error', bad); if (e) no(e); else ok(); }; el.addEventListener(name, good); el.addEventListener('error', bad); start();
});
export async function openClip(file: File): Promise<Clip> {
  const url = URL.createObjectURL(file), base = { id: crypto.randomUUID(), file, url, filter: '', quiet: false };
  try {
    if (file.type.startsWith('image/')) { const i = new Image(); i.src = url; await i.decode(); return { ...base, kind: 'foto', w: i.naturalWidth, h: i.naturalHeight, dur: 10, from: 0, to: STILL }; }
    if (!file.type.startsWith('video/')) throw new Error(t('Escolhe só fotografias e vídeos.'));
    const v = document.createElement('video'); v.muted = true; v.preload = 'metadata'; await once(v, 'loadedmetadata', () => { v.src = url; });
    // As gravações feitas no navegador só dizem quanto duram depois de se procurar o fim.
    if (!Number.isFinite(v.duration)) await once(v, 'durationchange', () => { v.currentTime = 1e7; });
    const dur = Math.round(v.duration * 10) / 10; if (!(dur > 0)) throw new Error(t('Não deu para abrir este vídeo.')); return { ...base, kind: 'video', w: v.videoWidth, h: v.videoHeight, dur, from: 0, to: dur };
  } catch (e) { URL.revokeObjectURL(url); throw e; }
}
const KINDS = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
/** Demora o mesmo que o resultado. `stop` cancela a meio. */
export async function join(clips: Clip[], o: { shape: Parameters<typeof frame>[1]; join: Join; say: (part: number) => void; stop: AbortSignal }): Promise<File> {
  const mime = KINDS.find((k) => MediaRecorder.isTypeSupported(k)); if (!mime || !canJoin()) throw new Error(t('Este navegador não consegue juntar vídeos.'));
  const { w, h } = frame(clips[0]!, o.shape), cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', { alpha: false })!, total = clips.reduce((n, k) => n + lasts(k), 0), sound = new AudioContext(), out = sound.createMediaStreamDestination(); await sound.resume();
  const stream = cv.captureStream(30); out.stream.getAudioTracks().forEach((k) => stream.addTrack(k)); const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 }), bits: Blob[] = []; rec.ondataavailable = (e) => { if (e.data.size) bits.push(e.data); };
  const paint = (src: CanvasImageSource, k: Clip, at: number, i: number) => {
    const z = Math.min(w / k.w, h / k.h), W = k.w * z, H = k.h * z; g.filter = 'none'; g.globalAlpha = 1; g.fillStyle = '#111111'; g.fillRect(0, 0, w, h); if (canFilter() && k.filter) g.filter = filterCss(k.filter); g.drawImage(src, (w - W) / 2, (h - H) / 2, W, H);
    const d = o.join === 'esbater' ? dark(at, lasts(k), i === 0, i === clips.length - 1) : 0; if (d > 0) { g.filter = 'none'; g.globalAlpha = Math.min(1, d); g.fillStyle = '#111111'; g.fillRect(0, 0, w, h); }
  };
  const halt = () => { if (o.stop.aborted) throw new DOMException('', 'AbortError'); }, frameOf = () => new Promise<void>((ok) => requestAnimationFrame(() => ok()));
  let done = 0, el: HTMLVideoElement | undefined;
  try {
    for (const [i, k] of clips.entries()) {
      halt(); const len = lasts(k);
      if (k.kind === 'foto') {
        const img = new Image(); img.src = k.url; await img.decode(); paint(img, k, 0, i); if (rec.state === 'inactive') rec.start(1000); else if (rec.state === 'paused') rec.resume();
        const from = performance.now(); for (let at = 0; at < len; at = (performance.now() - from) / 1000) { halt(); paint(img, k, at, i); o.say((done + Math.min(at, len)) / total); await frameOf(); }
      } else {
        const v = el = document.createElement('video'); v.playsInline = true; v.preload = 'auto'; await once(v, 'loadeddata', () => { v.src = k.url; }); if (k.from > 0) await once(v, 'seeked', () => { v.currentTime = k.from; });
        const from = sound.createMediaElementSource(v), vol = sound.createGain(); vol.gain.value = k.quiet ? 0 : 1; from.connect(vol).connect(out); paint(v, k, 0, i); await v.play(); if (rec.state === 'inactive') rec.start(1000); else if (rec.state === 'paused') rec.resume();
        // Se o vídeo encravar, não se fica à espera para sempre.
        let last = v.currentTime, still = performance.now();
        while (!v.ended && v.currentTime < k.to) { halt(); const at = v.currentTime - k.from; paint(v, k, at, i); o.say((done + Math.min(at, len)) / total); await frameOf(); if (v.currentTime !== last) { last = v.currentTime; still = performance.now(); } else if (performance.now() - still > 10_000) throw new Error(t('Um dos vídeos encravou. Tira-o e tenta outra vez.')); }
        v.pause(); from.disconnect(); vol.disconnect(); v.removeAttribute('src'); v.load(); el = undefined;
      }
      // Enquanto o clipe seguinte abre, a gravação espera: não ficam buracos.
      if (i < clips.length - 1 && rec.state === 'recording') rec.pause(); done += len;
    }
    const end = new Promise<void>((ok) => { rec.onstop = () => ok(); }); rec.stop(); await end; const type = mime.split(';')[0]!; return new File(bits, `video.${type.includes('mp4') ? 'mp4' : 'webm'}`, { type });
  } finally { if (rec.state !== 'inactive') { rec.onstop = null; rec.stop(); } if (el) { el.pause(); el.removeAttribute('src'); el.load(); } stream.getTracks().forEach((k) => k.stop()); void sound.close(); }
}
