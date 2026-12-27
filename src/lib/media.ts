// Tudo o que acontece a um ficheiro antes de sair daqui: medir, reduzir, gravar, transcrever.
import { getPrefs } from './prefs';
import { madeByAi, sharedMediaName } from '../../core/files';
import type { MediaRow, MediaUse } from '../../core/types';
import { backend } from '../api/backend';
import { locale, t } from './i18n';

export const FILTERS: [string, string, string][] = [['', 'Original', 'none'], ['nitido', 'Nítido', 'contrast(1.14) saturate(1.12)'], ['calor', 'Calor', 'sepia(.22) saturate(1.25) brightness(1.03)'], ['frio', 'Frio', 'hue-rotate(-12deg) saturate(.92) brightness(1.04)'], ['filme', 'Filme', 'contrast(.92) saturate(.82) brightness(1.07) sepia(.1)'], ['carvao', 'Carvão', 'grayscale(1) contrast(1.12)'], ['sepia', 'Sépia', 'sepia(.7) contrast(.96)'], ['noite', 'Noite', 'brightness(.82) contrast(1.18) saturate(.9)'], ['vivo', 'Vivo', 'saturate(1.5) contrast(1.06)']];
/** Um filtro pode trazer acertos de luz, contraste e cor: `calor|110,95,120`. Os números vêm de outras pessoas, por isso ficam sempre entre 50 e 150. */
export const splitFilter = (v = ''): [string, number, number, number] => { const [id = '', rest = ''] = v.split('|'), n = rest.split(',').map((k) => Math.min(150, Math.max(50, Number(k) || 100))); return [id, n[0] ?? 100, n[1] ?? 100, n[2] ?? 100]; };
export const joinFilter = (id: string, light: number, contrast: number, color: number) => (light === 100 && contrast === 100 && color === 100 ? id : `${id}|${light},${contrast},${color}`);
export const filterCss = (v?: string) => { const [id, a, b, c] = splitFilter(v), base = FILTERS.find(([k]) => k === id)?.[2] ?? 'none'; return a === 100 && b === 100 && c === 100 ? base : `${base === 'none' ? '' : `${base} `}brightness(${a / 100}) contrast(${b / 100}) saturate(${c / 100})`; };

const event = (el: EventTarget, ok: string) => new Promise<void>((yes, no) => { el.addEventListener(ok, () => yes(), { once: true }); el.addEventListener('error', () => no(new Error(t('Não deu para abrir esse ficheiro.'))), { once: true }); });
async function probe(file: Blob, tag: 'video' | 'audio') {
  const el = document.createElement(tag), url = URL.createObjectURL(file); el.preload = 'metadata'; el.muted = true; el.src = url; await event(el, 'loadedmetadata').catch(() => { throw new Error(t('Este navegador não consegue ler esse ficheiro.')); });
  // As gravações feitas no navegador não trazem a duração: só aparece depois de saltar para o fim.
  if (!Number.isFinite(el.duration)) { el.currentTime = 1e7; await event(el, 'durationchange').catch(() => {}); }
  const out = { dur: Math.round((Number.isFinite(el.duration) ? el.duration : 0) * 10) / 10, ...('videoWidth' in el && { w: el.videoWidth, h: el.videoHeight }) }; URL.revokeObjectURL(url); return out;
}
/** Reduz fotografias grandes. Os JPEG passam sempre por aqui, para perderem a localização e o modelo da câmara. Os GIF ficam como estão, para não perderem o movimento. */
async function shrink(file: File, wanted = 2048): Promise<{ blob: Blob; w: number; h: number }> {
  const light = getPrefs().send === 'leve', max = light ? Math.min(wanted, 1280) : wanted, bmp = await createImageBitmap(file).catch(() => { throw new Error(t('Não conseguimos abrir essa imagem. Experimenta outra.')); }), k = Math.min(1, max / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  const pre=file.type==='image/webp'?new Uint8Array(await file.slice(0,21).arrayBuffer()):undefined,animated=!!pre&&pre.length===21&&String.fromCharCode(...pre.subarray(12,16))==='VP8X'&&!!(pre[20]!&2);
  if (file.type === 'image/gif' || animated || (k === 1 && file.size < 400_000 && file.type !== 'image/jpeg')) { const actual={w:bmp.width,h:bmp.height};bmp.close(); return { blob: file, ...actual }; }
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d')!.drawImage(bmp, 0, 0, w, h); bmp.close(); return { blob: await new Promise<Blob>((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error('blob'))), 'image/jpeg', light ? 0.72 : 0.86)), w, h };
}
export async function send(file: File, o: { asFile?: boolean; onProgress?: (p: number) => void; max?: number } = {}): Promise<MediaRow> {
  const up = { name: file.name, ...o }; if (o.asFile) return backend().upload(file, up);
  if (file.type.startsWith('image/')) { const ai = madeByAi(new Uint8Array(await file.slice(0, 4_000_000).arrayBuffer())), { blob, w, h } = await shrink(file, o.max); return backend().upload(blob, { ...up, name:sharedMediaName('foto',undefined,blob.type), w, h, ai }); }
  if (/^(video|audio)\//.test(file.type)) return backend().upload(file, { ...up, name:sharedMediaName(file.type.startsWith('video/')?'video':'audio',undefined,file.type), ...await probe(file, file.type.startsWith('video/') ? 'video' : 'audio') });
  return backend().upload(file, { ...up, asFile: true });
}
/** Doze cores da fotografia, para se ver desfocada antes de chegar. Só vai nas publicações: quem a recebe já podia ver a fotografia. */
export async function toneOf(file: Blob): Promise<string | undefined> {
  try { const bmp = await createImageBitmap(file, { resizeWidth: 4, resizeHeight: 3, resizeQuality: 'medium' }), cv = document.createElement('canvas'); cv.width = 4; cv.height = 3; const g = cv.getContext('2d')!; g.drawImage(bmp, 0, 0, 4, 3); bmp.close(); const d = g.getImageData(0, 0, 4, 3).data; let out = ''; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) out += d[i + k]!.toString(16).padStart(2, '0'); return out; } catch { return undefined; }
}
export const use = (m: MediaRow): MediaUse => ({ id: m.id, kind: m.kind, name: m.name, size: m.size, ...(m.w && { w: m.w }), ...(m.h && { h: m.h }), ...(m.dur && { dur: m.dur }) });
export const pick = (accept: string, multiple = false) => new Promise<File[]>((ok) => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = multiple; i.onchange = () => ok([...i.files ?? []]); i.oncancel = () => ok([]); i.click(); });

// ---------- gravar ----------
const TYPES = { video: ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'], audio: ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'] };
export const canRecord = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
export async function camera(o: MediaStreamConstraints) { try { return await navigator.mediaDevices.getUserMedia(o); } catch (e) { const n = (e as Error).name; throw new Error(n === 'NotAllowedError' ? t('Falta dares autorização ao microfone e à câmara, nas definições do navegador.') : n === 'NotFoundError' ? t('Não encontrámos um microfone ou uma câmara neste aparelho.') : t('Não conseguimos ligar a câmara ou o microfone. Vê se outra aplicação os está a usar.')); } }
export function record(stream: MediaStream, kind: 'video' | 'audio') {
  const mime = TYPES[kind].find((m) => MediaRecorder.isTypeSupported(m)), rec = new MediaRecorder(stream, { ...(mime && { mimeType: mime }), ...(kind === 'video' && { videoBitsPerSecond: 2_500_000 }) }), parts: Blob[] = []; rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); }; rec.start(1000);
  // O relógio só conta o que ficou gravado, sem as pausas.
  let from = Date.now(), before = 0;
  return { secs: () => (before + (rec.state === 'recording' ? Date.now() - from : 0)) / 1000, pause: () => { if (rec.state === 'recording') { before += Date.now() - from; rec.pause(); } }, resume: () => { if (rec.state === 'paused') { rec.resume(); from = Date.now(); } },
    /** O que já está gravado, para ouvir a meio. */
    peek: () => new Promise<Blob>((ok) => { rec.requestData(); setTimeout(() => ok(new Blob(parts, { type: rec.mimeType || mime || `${kind}/webm` })), 120); }),
    stop: () => new Promise<File>((ok) => { rec.onstop = () => { const type = (rec.mimeType || mime || `${kind}/webm`).split(';')[0]!; ok(new File(parts, `${kind === 'video' ? t('video') : t('voz')}.${type.includes('mp4') ? 'mp4' : type.includes('ogg') ? 'ogg' : 'webm'}`, { type })); }; if (rec.state === 'recording') before += Date.now() - from; if (rec.state === 'inactive') rec.onstop(new Event('stop')); else rec.stop(); }) };
}

const drawn = new Map<string, Promise<number[] | undefined>>();
/** A forma do som, em 28 barras. Sem ela, quem mostra usa uma inventada. */
export function peaks(id: string, src: string): Promise<number[] | undefined> {
  let job = drawn.get(id); if (job) return job;
  job = (async () => { try { const data = await (await fetch(src)).arrayBuffer(); if (data.byteLength > 6e6) return; const wave = (await new OfflineAudioContext(1, 1, 16_000).decodeAudioData(data)).getChannelData(0), n = 28, step = Math.floor(wave.length / n); if (!step) return; const list = Array.from({ length: n }, (_, i) => { let sum = 0; for (let k = i * step; k < (i + 1) * step; k += 8) sum += wave[k]! ** 2; return Math.sqrt(sum / (step / 8)); }), top = Math.max(...list, 0.01); return list.map((x) => 14 + (x / top) * 86); } catch { return undefined; } })();
  drawn.set(id, job); return job;
}

// ---------- transcrever ----------
interface Speech { lang: string; continuous: boolean; interimResults: boolean; start(track?: MediaStreamTrack): void; stop(): void; onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null }
const Maker = () => (globalThis as unknown as Record<string, new () => Speech>).SpeechRecognition ?? (globalThis as unknown as Record<string, new () => Speech>).webkitSpeechRecognition;
export const canListen = () => !!Maker();
/** Passa a fala a texto com o reconhecimento do navegador. `track` transcreve um ficheiro em vez do microfone, onde houver suporte. */
export function listen(on: (text: string, final: boolean) => void, track?: MediaStreamTrack) {
  const M = Maker(); if (!M) return; let over = false; const r = new M(); r.lang = locale; r.continuous = true; r.interimResults = true;
  r.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) { const x = e.results[i]!; on(x[0]!.transcript.trim(), x.isFinal); } }; r.onend = () => { if (!over) try { r.start(track); } catch { over = true; } }; r.onerror = (e) => { if (e.error !== 'no-speech') over = true; };
  try { r.start(track); } catch { return; } return () => { over = true; r.stop(); };
}
export type Caption = { at: number; to: number; text: string };
/** Legendas de um ficheiro já gravado: toca-se em silêncio e ouve-se a pista de som. */
export function captionFile(url: string, on: (list: Caption[], part: number) => void): Promise<Caption[]> {
  return new Promise((ok, no) => {
    const v = document.createElement('video') as HTMLVideoElement & { captureStream?(): MediaStream }; v.src = url; v.crossOrigin = 'anonymous'; const list: Caption[] = []; let from = 0, stop: (() => void) | undefined; const bad = () => { stop?.(); v.pause(); no(new Error(t('Este navegador não faz legendas automáticas de ficheiros. Podes escrevê-las à mão.'))); };
    v.onerror = bad; v.onended = () => { setTimeout(() => { stop?.(); ok(list); }, 1500); }; v.ontimeupdate = () => on(list, v.duration ? v.currentTime / v.duration : 0);
    v.onplaying = () => { if (stop) return; const track = v.captureStream?.().getAudioTracks()[0], a = new AudioContext(), src = a.createMediaElementSource(v); src.connect(a.createGain()); if (!track) return bad(); stop = listen((text, final) => { if (!final || !text) return; list.push({ at: from, to: v.currentTime, text }); from = v.currentTime; on([...list], v.currentTime / v.duration); }, track); if (!stop) bad(); };
    void v.play().catch(bad);
  });
}
export const where = () => new Promise<{ lat: number; lng: number }>((ok, no) => { if (!navigator.geolocation) return no(new Error(t('Este navegador não nos consegue dizer onde estás.'))); navigator.geolocation.getCurrentPosition((p) => ok({ lat: Math.round(p.coords.latitude * 1e5) / 1e5, lng: Math.round(p.coords.longitude * 1e5) / 1e5 }), () => no(new Error(t('Falta dares autorização para sabermos onde estás.'))), { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 }); });
