// Tudo o que acontece a um ficheiro antes de sair daqui: medir, reduzir, gravar, transcrever.
import { getPrefs } from './prefs';
import { madeByAi } from '../../core/files';
import type { MediaRow, MediaUse } from '../../core/types';
import { backend } from '../api/backend';
import { locale, t } from './i18n';

export const FILTERS: [string, string, string][] = [['', 'Original', 'none'], ['nitido', 'Nítido', 'contrast(1.14) saturate(1.12)'], ['calor', 'Calor', 'sepia(.22) saturate(1.25) brightness(1.03)'], ['frio', 'Frio', 'hue-rotate(-12deg) saturate(.92) brightness(1.04)'], ['filme', 'Filme', 'contrast(.92) saturate(.82) brightness(1.07) sepia(.1)'], ['carvao', 'Carvão', 'grayscale(1) contrast(1.12)'], ['sepia', 'Sépia', 'sepia(.7) contrast(.96)'], ['noite', 'Noite', 'brightness(.82) contrast(1.18) saturate(.9)'], ['vivo', 'Vivo', 'saturate(1.5) contrast(1.06)']];
/** Um filtro pode trazer acertos de luz, contraste e cor: `calor|110,95,120`. Os números vêm de outras pessoas, por isso ficam sempre entre 50 e 150. */
export const splitFilter = (v = ''): [string, number, number, number] => { const [id = '', rest = ''] = v.split('|'), n = rest.split(',').map((k) => Math.min(150, Math.max(50, Number(k) || 100))); return [id, n[0] ?? 100, n[1] ?? 100, n[2] ?? 100]; };
export const joinFilter = (id: string, light: number, contrast: number, color: number) => (light === 100 && contrast === 100 && color === 100 ? id : `${id}|${light},${contrast},${color}`);
export const filterCss = (v?: string) => { const [id, a, b, c] = splitFilter(v), base = FILTERS.find(([k]) => k === id)?.[2] ?? 'none'; return a === 100 && b === 100 && c === 100 ? base : `${base === 'none' ? '' : `${base} `}brightness(${a / 100}) contrast(${b / 100}) saturate(${c / 100})`; };

/** Os navegadores podem interromper a leitura de um ficheiro local sem emitir o evento esperado. */
const mediaEvent = (el: HTMLMediaElement, name: string, start: () => void, limit: number, timeout: string, ready?: () => boolean) => new Promise<void>((yes, no) => {
  let finished = false;
  const finish = (error?: Error) => {
    if (finished) return; finished = true; clearTimeout(timer);
    el.removeEventListener(name, onReady); el.removeEventListener('error', onError); el.removeEventListener('abort', onError);
    if (error) no(error); else yes();
  };
  const onReady = () => { if (!ready || ready()) finish(); };
  const onError = () => finish(new Error(t('Este navegador não consegue ler esse ficheiro. Experimenta outra vez ou escolhe outro.')));
  const timer = setTimeout(() => finish(new Error(t(timeout))), limit);
  // Ouvir antes de atribuir src ou procurar o fim: não perder eventos imediatos.
  el.addEventListener(name, onReady); el.addEventListener('error', onError); el.addEventListener('abort', onError);
  try { start(); if (ready?.()) finish(); } catch { onError(); }
});
export async function probe(file: Blob, tag: 'video' | 'audio') {
  const el = document.createElement(tag), url = URL.createObjectURL(file);
  try {
    el.preload = 'metadata'; el.muted = true;
    await mediaEvent(el, 'loadedmetadata', () => { el.src = url; }, 20_000, 'A leitura do ficheiro está a demorar demasiado. Tenta novamente.');
    // As gravações locais podem ter duração infinita até se procurar o fim. Não
    // deixar um compositor bloqueado nem enviar uma duração inventada.
    if (!Number.isFinite(el.duration)) await mediaEvent(el, 'durationchange', () => { el.currentTime = 1e7; }, 5_000, 'Não foi possível determinar a duração do ficheiro. Tenta novamente ou escolhe outro.', () => Number.isFinite(el.duration));
    return { dur: Math.round(el.duration * 10) / 10, ...('videoWidth' in el && { w: el.videoWidth, h: el.videoHeight }) };
  } finally {
    // O ficheiro continua com o utilizador; só se liberta o descodificador temporário.
    try { el.removeAttribute('src'); el.load(); } catch { /* navegador já interrompeu a leitura */ }
    URL.revokeObjectURL(url);
  }
}
/** Reduz fotografias grandes. Os JPEG, os AVIF e o que não se sabe limpar no servidor passam sempre por aqui, para perderem a localização e o modelo da câmara. Os GIF ficam como estão, para não perderem o movimento. */
async function shrink(file: File, wanted = 2048): Promise<{ blob: Blob; w: number; h: number }> {
  const light = getPrefs().send === 'leve', max = light ? Math.min(wanted, 1280) : wanted, bmp = await createImageBitmap(file).catch(() => { throw new Error(t('Não conseguimos abrir essa imagem. Experimenta outra.')); }), k = Math.min(1, max / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  const pre=file.type==='image/webp'?new Uint8Array(await file.slice(0,21).arrayBuffer()):undefined,animated=!!pre&&pre.length===21&&String.fromCharCode(...pre.subarray(12,16))==='VP8X'&&!!(pre[20]!&2);
  if (file.type === 'image/gif' || animated || (k === 1 && file.size < 400_000 && /^image\/(png|webp)$/.test(file.type))) { const actual={w:bmp.width,h:bmp.height};bmp.close(); return { blob: file, ...actual }; }
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d')!.drawImage(bmp, 0, 0, w, h); bmp.close(); return { blob: await new Promise<Blob>((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error('blob'))), 'image/jpeg', light ? 0.72 : 0.86)), w, h };
}
export async function send(file: File, o: { asFile?: boolean; onProgress?: (p: number) => void; max?: number } = {}): Promise<MediaRow> {
  const up = { name: file.name, ...o }; if (o.asFile) return backend().upload(file, up);
  if (file.type.startsWith('image/')) { const ai = madeByAi(new Uint8Array(await file.slice(0, 4_000_000).arrayBuffer())), { blob, w, h } = await shrink(file, o.max); return backend().upload(blob, { ...up, name:'fotografia', w, h, ai }); }
  if (/^(video|audio)\//.test(file.type)) return backend().upload(file, { ...up, name:file.type.startsWith('video/')?'video':'audio', ...await probe(file, file.type.startsWith('video/') ? 'video' : 'audio') });
  return backend().upload(file, { ...up, asFile: true });
}
export const toneOf=(file:Blob)=>import('./imageTone').then(m=>m.toneOf(file),()=>undefined);
export const use = (m: MediaRow): MediaUse => ({ id: m.id, kind: m.kind, name: m.name, size: m.size, ...(m.w && { w: m.w }), ...(m.h && { h: m.h }), ...(m.dur && { dur: m.dur }) });
export const pick = (accept: string, multiple = false) => new Promise<File[]>((ok) => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = multiple; i.onchange = () => ok([...i.files ?? []]); i.oncancel = () => ok([]); i.click(); });

// ---------- gravar ----------
const TYPES = { video: ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'], audio: ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'] };
export const canRecord = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
export async function camera(o: MediaStreamConstraints) { try { return await navigator.mediaDevices.getUserMedia(o); } catch (e) { const n = (e as Error).name; throw new Error(n === 'NotAllowedError' ? t('Falta dares autorização ao microfone e à câmara, nas definições do navegador.') : n === 'NotFoundError' ? t('Não encontrámos um microfone ou uma câmara neste aparelho.') : t('Não conseguimos ligar a câmara ou o microfone. Vê se outra aplicação os está a usar.')); } }
export function record(stream: MediaStream, kind: 'video' | 'audio', bits = 2_500_000) {
  const mime = TYPES[kind].find((m) => MediaRecorder.isTypeSupported(m)), rec = new MediaRecorder(stream, { ...(mime && { mimeType: mime }), ...(kind === 'video' && { videoBitsPerSecond: bits }) }), parts: Blob[] = []; rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); }; rec.start(1000);
  // O relógio só conta o que ficou gravado, sem as pausas.
  let from = Date.now(), before = 0;
  return { secs: () => (before + (rec.state === 'recording' ? Date.now() - from : 0)) / 1000, pause: () => { if (rec.state === 'recording') { before += Date.now() - from; rec.pause(); } }, resume: () => { if (rec.state === 'paused') { rec.resume(); from = Date.now(); } },
    /** O que já está gravado, para ouvir a meio. */
    peek: () => new Promise<Blob>((ok) => { rec.requestData(); setTimeout(() => ok(new Blob(parts, { type: rec.mimeType || mime || `${kind}/webm` })), 120); }),
    stop: () => new Promise<File>((ok) => { rec.onstop = () => { const type = (rec.mimeType || mime || `${kind}/webm`).split(';')[0]!; ok(new File(parts, `${kind === 'video' ? t('video') : t('voz')}.${type.includes('mp4') ? 'mp4' : type.includes('ogg') ? 'ogg' : 'webm'}`, { type })); }; if (rec.state === 'recording') before += Date.now() - from; if (rec.state === 'inactive') rec.onstop(new Event('stop')); else rec.stop(); }) };
}

export const peaks=(id:string,src:string)=>import('./waveform').then(m=>m.peaks(id,src),()=>undefined);

// ---------- transcrever ----------
interface Speech { processLocally?: boolean; lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null }
const Maker = () => (globalThis as unknown as Record<string, new () => Speech>).SpeechRecognition ?? (globalThis as unknown as Record<string, new () => Speech>).webkitSpeechRecognition;
export const canListen = () => { const M = Maker(); return !!M && 'processLocally' in M.prototype; };
/** Só para legendas pedidas explicitamente durante uma gravação de microfone. Não tentar transcrever ficheiros: um browser pode ignorar o argumento de pista e abrir o microfone. */
export function listen(on: (text: string, final: boolean) => void, track?: MediaStreamTrack) {
  if (track !== undefined || !canListen()) return;
  try {
    const r = new (Maker()!)(); let over = false; r.processLocally = true; if (r.processLocally !== true) return; r.lang = locale; r.continuous = true; r.interimResults = true;
    r.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) { const x = e.results[i]!; on(x[0]!.transcript.trim(), x.isFinal); } }; r.onend = () => { if (!over && r.processLocally === true) try { r.start(); } catch { over = true; } }; r.onerror = (e) => { if (e.error !== 'no-speech') over = true; };
    r.start(); return () => { over = true; try { r.stop(); } catch { /* já terminou */ } };
  } catch { /* motor local indisponível: nunca recorrer a um serviço remoto */ }
}
export type Caption = { at: number; to: number; text: string };
export const where = () => new Promise<{ lat: number; lng: number }>((ok, no) => { if (!navigator.geolocation) return no(new Error(t('Este navegador não nos consegue dizer onde estás.'))); navigator.geolocation.getCurrentPosition((p) => ok({ lat: Math.round(p.coords.latitude * 1e5) / 1e5, lng: Math.round(p.coords.longitude * 1e5) / 1e5 }), () => no(new Error(t('Falta dares autorização para sabermos onde estás.'))), { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 }); });
