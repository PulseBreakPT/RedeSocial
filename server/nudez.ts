// Vê se uma fotografia ou um vídeo tem nudez ou conteúdo sexual. Corre tudo aqui: nenhuma imagem sai deste servidor.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Readable } from 'node:stream';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';
import { CERTO } from '../core/porteiro';
import type { MediaRow } from '../core/types';

const SIDE = 384, FRAME = SIDE * SIDE * 3, SHOTS = 12, LIMIT = 40_000;
const model = () => [new URL('./nudez.onnx', import.meta.url), new URL('./modelos/nudez.onnx', import.meta.url), pathToFileURL(join(process.cwd(), 'server/modelos/nudez.onnx'))].filter((u) => u.protocol === 'file:').map((u) => fileURLToPath(u)).find((p) => existsSync(p));
/** As contas pesadas ficam noutra linha de trabalho, para o servidor não parar enquanto pensa. */
const WORK = `const { parentPort, workerData } = require('node:worker_threads');
const ready = import(workerData.ort).then(async (m) => { const ort = m.default?.InferenceSession ? m.default : m; ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error'; return { ort, s: await ort.InferenceSession.create(workerData.model, { executionProviders: ['wasm'] }) }; });
ready.then(() => parentPort.postMessage({ id: 0 }), (e) => parentPort.postMessage({ id: 0, error: String(e && e.message) }));
parentPort.on('message', async ({ id, rgb }) => { try { const { ort, s } = await ready, n = rgb.length / ${FRAME}; let top = 0;
  // Uma de cada vez: a memória gasta é sempre a mesma.
  for (let k = 0; k < n; k++) { const x = new Float32Array(${FRAME}), P = ${SIDE * SIDE}; for (let i = 0; i < P; i++) for (let c = 0; c < 3; c++) x[c * P + i] = rgb[k * ${FRAME} + i * 3 + c] / 127.5 - 1; top = Math.max(top, (await s.run({ x: new ort.Tensor('float32', x, [1, 3, ${SIDE}, ${SIDE}]) })).p.data[0]); }
  parentPort.postMessage({ id, top }); } catch (e) { parentPort.postMessage({ id, error: String(e && e.message) }); } });`;

const all = async (r: Readable, max: number) => { const out: Buffer[] = []; let n = 0; for await (const k of r) { n += (k as Buffer).length; if (n > max) throw new Error('grande'); out.push(k as Buffer); } return Buffer.concat(out); };
/** A largura e a altura escritas no ficheiro, lidas antes de o abrir: uma imagem desmedida não pode encher a memória. */
export function medida(b: Buffer): [number, number] | undefined {
  if (b.length < 30) return;
  if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b.toString('latin1', 0, 4) === 'GIF8') return [b.readUInt16LE(6), b.readUInt16LE(8)];
  if (b.toString('latin1', 8, 12) === 'WEBP') { const k = b.toString('latin1', 12, 16); if (k === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1]; if (k === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >>> 14) & 0x3fff) + 1]; } return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]; }
  if (b.readUInt16BE(0) === 0xffd8) for (let i = 2; i + 9 < b.length;) { if (b[i] !== 0xff) return; const k = b[i + 1]!; if (k === 0xff) { i++; continue; } if (k >= 0xc0 && k <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(k)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + b.readUInt16BE(i + 2); }
  return undefined;
}
/** Tem mais imagens do que a primeira. */
export const mexe = (b: Buffer) => { const t = b.toString('latin1', 0, 4); if (t === 'GIF8') { const mark = Buffer.from([0x21, 0xf9, 4]), first = b.indexOf(mark); return first >= 0 && b.indexOf(mark, first + 3) >= 0; } return t === 'RIFF' ? b.subarray(0, 64).includes('ANIM') : b.subarray(0, 4096).includes('acTL'); };
/** O centro e, nas imagens compridas, também as pontas: o que interessa pode não estar a meio. */
async function photo(file: Buffer): Promise<Buffer> {
  const size = medida(file); if (!size || size[0] * size[1] > 60_000_000 || !size[0] || !size[1]) throw new Error('medida');
  const { createCanvas, loadImage } = await import('@napi-rs/canvas'), img = await loadImage(file), { width: w, height: h } = img, side = Math.min(w, h), spare = Math.max(w, h) - side, out: Buffer[] = [];
  if (!side) throw new Error('vazia');
  for (const k of spare > side * 0.3 ? [0, spare / 2, spare] : [spare / 2]) {
    // Reduzir aos meios evita serrilhado, que baralhava o modelo.
    let step = Math.max(SIDE, Math.min(side, 4 * SIDE)), c = createCanvas(step, step), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, step, step); g.imageSmoothingQuality = 'high'; g.drawImage(img, w > h ? k : 0, w > h ? 0 : k, side, side, 0, 0, step, step);
    while (step > SIDE) { const next = Math.max(SIDE, Math.ceil(step / 2)), d = createCanvas(next, next); g = d.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, next, next); c = d; step = next; }
    const px = g.getImageData(0, 0, SIDE, SIDE).data, rgb = Buffer.allocUnsafe(FRAME); for (let i = 0, j = 0; i < px.length; i += 4) { rgb[j++] = px[i]!; rgb[j++] = px[i + 1]!; rgb[j++] = px[i + 2]!; } out.push(rgb);
  }
  return Buffer.concat(out);
}
/** Instantes do vídeo, espalhados do princípio ao fim. O ffmpeg só lê este ficheiro, sem rede e com tempo contado. */
async function video(file: Buffer, ffmpeg: string, secs: number): Promise<Buffer> {
  const dir = await mkdtemp(join(tmpdir(), 'lusorae-video-')), path = join(dir, 'v');
  try {
    await writeFile(path, file, { mode: 0o600 });
    const run = (every: string) => new Promise<Buffer>((ok, no) => {
      const p = spawn(ffmpeg, ['-nostdin', '-v', 'error', '-protocol_whitelist', 'file,pipe', '-threads', '1', '-i', path, '-an', '-sn', '-vf', `${every},scale=${SIDE}:${SIDE}:force_original_aspect_ratio=increase,crop=${SIDE}:${SIDE}`, '-frames:v', String(SHOTS), '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1'], { stdio: ['ignore', 'pipe', 'ignore'], env: {} }), timer = setTimeout(() => p.kill('SIGKILL'), LIMIT);
      let out = Buffer.alloc(0); const parts: Buffer[] = []; p.stdout.on('data', (k: Buffer) => parts.push(k)); p.on('error', (e) => { clearTimeout(timer); no(e); });
      p.on('close', (code) => { clearTimeout(timer); out = Buffer.concat(parts); if (code !== 0 || out.length < FRAME) no(new Error('video')); else ok(out.subarray(0, out.length - (out.length % FRAME))); });
    });
    return await run(secs > SHOTS ? `fps=${(SHOTS / secs).toFixed(5)}` : 'fps=1').catch(() => run('fps=1'));
  } finally { await rm(dir, { recursive: true, force: true }); }
}
const findFfmpeg = () => [process.env.LARGO_FFMPEG, '/usr/bin/ffmpeg', '/usr/local/bin/ffmpeg'].find((p): p is string => !!p && existsSync(p));

export interface Watcher { /** De 0 a 100, ou nada se não se conseguiu ver. */ look(m: MediaRow, read: () => Readable): Promise<number | undefined>; state(): { photos: boolean; videos: boolean }; close(): Promise<void> }
export function watcher(): Watcher {
  const file = model(), ffmpeg = findFfmpeg(); let worker: Worker | undefined, ready: Promise<boolean> | undefined, n = 0, up = !!file, line: Promise<unknown> = Promise.resolve();
  const waiting = new Map<number, (v: number | undefined) => void>();
  const stop = () => { for (const f of waiting.values()) f(undefined); waiting.clear(); worker = undefined; ready = undefined; };
  const wake = () => (ready ??= new Promise<boolean>((ok) => {
    let w: Worker; try { w = worker = new Worker(WORK, { eval: true, workerData: { model: file, ort: pathToFileURL(createRequire(import.meta.url).resolve('onnxruntime-web')).href } }); } catch { up = false; return ok(false); }
    w.unref(); w.on('message', (m: { id: number; top?: number; error?: string }) => { if (!m.id) { up = !m.error; if (m.error) console.error('O verificador de imagens não arrancou'); ok(up); return; } waiting.get(m.id)?.(m.error || m.top === undefined ? undefined : Math.round(m.top * 100)); waiting.delete(m.id); });
    w.on('error', () => { up = false; ok(false); stop(); }); w.on('exit', () => { if (worker === w) { ok(false); stop(); } });
  }));
  const think = async (rgb: Buffer) => { if (!(await wake())) return; const id = ++n; return new Promise<number | undefined>((ok) => { const timer = setTimeout(() => { waiting.delete(id); ok(undefined); void worker?.terminate(); }, LIMIT); waiting.set(id, (v) => { clearTimeout(timer); ok(v); }); worker!.postMessage({ id, rgb: new Uint8Array(rgb) }); }); };
  return {
    look(m, read) {
      if (!file || (m.kind !== 'foto' && !(m.kind === 'video' && ffmpeg))) return Promise.resolve(undefined);
      // Uma de cada vez: muitas pessoas a publicar ao mesmo tempo não enchem a memória.
      const job = line.then(async () => { const b = await all(read(), 256 * 1024 * 1024); if (m.kind === 'video') return think(await video(b, ffmpeg!, m.dur ?? 0));
        const first = await think(await photo(b)); if (first === undefined || first >= CERTO || !mexe(b)) return first;
        // Numa imagem animada, o resto pode não ser como a primeira. Sem forma de ver, uma pessoa vê.
        const rest = ffmpeg ? await think(await video(b, ffmpeg, 0)) : undefined; return rest === undefined ? undefined : Math.max(first, rest); }).catch(() => undefined); line = job; return job;
    },
    state: () => ({ photos: up, videos: up && !!ffmpeg }), async close() { const w = worker; stop(); await w?.terminate(); },
  };
}
