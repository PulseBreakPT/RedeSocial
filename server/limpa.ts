// Tira a localização e os outros dados que o aparelho escreve nos vídeos e nos áudios, antes de alguém os poder abrir.
// Não volta a comprimir: copia só a imagem e o som para um ficheiro novo, por isso a qualidade fica igual e quase não gasta processador.
import { spawn } from 'node:child_process';
import { createReadStream, createWriteStream, rmSync, lstatSync, readdirSync } from 'node:fs';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { Db } from '../core/store';
import type { MediaRow } from '../core/types';
import { leveId } from './leve';
import type { Files } from './storage';

const LIMIT = 2 * 60_000, MOST = 2, PREFIX = 'lusorae-limpa-';
/** O formato de saída é o de entrada. Um .mov continua .mov, para aceitar o mesmo som. */
const FORMATS: Record<string, string> = { 'video/mp4': 'mp4', 'audio/mp4': 'ipod', 'video/webm': 'webm', 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/wav': 'wav' };
/** O que o navegador grava na própria app vem nestes formatos e sem localização: sem ffmpeg, continua a entrar. */
export const semRisco = (mime: string) => /^(video|audio)\/(webm|ogg)$/.test(mime);
export const limpavel = (mime: string) => mime in FORMATS;
const formatOf = (mime: string, head: Uint8Array) => (mime === 'video/mp4' && Buffer.from(head.subarray(8, 12)).toString('latin1') === 'qt  ' ? 'mov' : FORMATS[mime]!);

/** Os argumentos: uma faixa de imagem e uma de som, sem capa, legendas, dados do sensor, capítulos ou etiquetas. */
const args = (from: string, to: string, format: string, video: boolean, cap: number) => ['-nostdin', '-v', 'error', '-protocol_whitelist', 'file,pipe', '-threads', '1', '-i', from,
  ...(video ? ['-map', '0:V:0', '-map', '0:a:0?'] : ['-map', '0:a:0']), '-sn', '-dn', '-map_metadata', '-1', '-map_chapters', '-1', '-c', 'copy', '-fflags', '+bitexact',
  ...(format === 'mp4' || format === 'mov' || format === 'ipod' ? ['-movflags', '+faststart'] : []), ...(format === 'mp3' ? ['-id3v2_version', '0', '-write_id3v1', '0'] : []), '-fs', String(cap), '-f', format, '-y', to];

let busy = 0; const line: (() => void)[] = [];
const turn = async () => { if (busy >= MOST) await new Promise<void>((ok) => line.push(ok)); else busy++; };
const done = () => { const next = line.shift(); if (next) next(); else busy--; };
function run(ffmpeg: string, list: string[], stop?: AbortSignal) {
  return new Promise<void>((ok, no) => {
    const p = spawn(ffmpeg, list, { stdio: 'ignore', env: {}, ...(stop && { signal: stop }) }), timer = setTimeout(() => p.kill('SIGKILL'), LIMIT);
    p.on('error', (e) => { clearTimeout(timer); no(e); }); p.on('close', (code) => { clearTimeout(timer); if (code) no(new Error('ffmpeg')); else ok(); });
  });
}
/** O cabeçalho volta a escrever-se e pode crescer um pouco num ficheiro minúsculo. */
const ROOM = 256 * 1024;
/** Recebe o ficheiro, limpa-o e entrega-o a `keep`. Se algo falhar não se guarda nada: nunca segue o original. */
export async function limpa<R>(ffmpeg: string, body: Readable, o: { mime: string; head: Uint8Array; max: number; stop?: AbortSignal }, keep: (clean: () => Readable, size: number) => Promise<R>): Promise<R> {
  const dir = await mkdtemp(join(tmpdir(), PREFIX)), from = join(dir, 'de'), to = join(dir, 'para');
  try {
    await pipeline(body, createWriteStream(from, { flags: 'wx', mode: 0o600 }), ...(o.stop ? [{ signal: o.stop }] : []));
    const was = (await stat(from)).size, cap = o.max + ROOM;
    await turn(); try { await run(ffmpeg, args(from, to, formatOf(o.mime, o.head), o.mime.startsWith('video/'), cap), o.stop); } finally { done(); }
    const { size } = await stat(to);
    // O corte por tamanho do ffmpeg não dá erro: um ficheiro cortado não pode passar por bom.
    if (!size || size >= cap || (was > 4 * ROOM && size > was * 1.2)) throw new Error('limpeza');
    return await keep(() => createReadStream(to), size);
  } finally { await rm(dir, { recursive: true, force: true }); }
}

/** Restos de um processo que caiu a meio. Só os nossos, só pastas a sério e só as que já ninguém pode estar a usar. */
export function varreRestos(now = Date.now(), base = tmpdir()) {
  let n = 0; for (const name of readdirSync(base)) if (/^lusorae-(limpa|leve)-\w{6}$/.test(name)) try { const p = join(base, name), st = lstatSync(p); if (st.isDirectory() && st.uid === process.getuid?.() && st.mtimeMs < now - 36e5) { rmSync(p, { recursive: true, force: true }); n++; } } catch { /* outro processo já o apagou */ }
  return n;
}

// ---------- os que foram enviados antes ----------
interface Kv { get(id: string): { value: string } | undefined; put(r: { id: string; value: string }): unknown }
/** `antes`: quando isto começou a limpar à entrada. `feito`: até onde já se foi. `troca`: um ficheiro a meio de ser trocado. `falhou`: os que não deu para limpar. */
interface Mark { antes: number; feito: string; troca?: { id: string; size: number }; falhou: number }
const KEY = 'limpeza-media', newOf = (id: string) => `${id}~limpo`, orderOf = (m: MediaRow) => `${String(m.at).padStart(16, '0')}:${m.id}`;
const read = (kv: Kv): Mark | undefined => { const v = kv.get(KEY)?.value; return v ? JSON.parse(v) as Mark : undefined; }, write = (kv: Kv, m: Mark) => { kv.put({ id: KEY, value: JSON.stringify(m) }); };
/** Marca o início. Daí para a frente tudo entra limpo, e só falta tratar do que já cá estava. */
export const inicia = (kv: Kv, now: number) => { if (!read(kv)) write(kv, { antes: now, feito: '', falhou: 0 }); };
export const porLimpar = (db: Db, kv: Kv): MediaRow | undefined => { const k = read(kv); return k && db.media.all().filter((m) => m.at < k.antes && (m.kind === 'video' || m.kind === 'audio') && limpavel(m.mime) && orderOf(m) > k.feito).sort((a, b) => (orderOf(a) < orderOf(b) ? -1 : 1))[0]; };
const toBuffer = async (r: Readable, max: number) => { const all: Buffer[] = []; let n = 0; for await (const b of r) { all.push(b as Buffer); n += (b as Buffer).length; if (n >= max) break; } return Buffer.concat(all).subarray(0, max); };
/** Põe a cópia limpa no lugar do original. Entre apagar um e guardar o outro há sempre uma cópia inteira guardada com outro nome. */
async function troca(db: Db, files: Files, id: string, size: number) {
  if (await files.size(newOf(id)) !== size) return false;
  if (db.media.has(id)) { await files.drop([id]); if (await files.put(id, files.get(newOf(id)), size) !== size) throw new Error('troca'); if (db.media.has(id)) db.media.patch(id, { size }); else await files.drop([id, leveId(id)]); }
  await files.drop([newOf(id)]); return true;
}
/** Se o processo caiu durante uma troca, acaba-a antes de haver pedidos. */
export async function acabaTroca(db: Db, kv: Kv, files: Files) { const k = read(kv); if (!k?.troca) return; const { troca: t, ...rest } = k; await troca(db, files, t.id, t.size); write(kv, rest); }
/** Limpa um ficheiro antigo. Um que não se consiga limpar fica como estava e conta-se, para não se dizer que está tudo tratado. */
export async function limpaAntigo(ffmpeg: string, db: Db, kv: Kv, files: Files, m: MediaRow, settle: () => Promise<void>, stop: AbortSignal): Promise<boolean> {
  // Uma troca por acabar vem sempre primeiro: nessa altura a cópia limpa pode ser a única.
  if (read(kv)?.troca) { await acabaTroca(db, kv, files); await settle(); return true; }
  const k = read(kv)!; let ok = false;
  try {
    const head = await toBuffer(files.get(m.id, 0, 63), 64); await files.drop([newOf(m.id)]);
    const size = await limpa(ffmpeg, files.get(m.id), { mime: m.mime, head, max: m.size, stop }, (clean, n) => files.put(newOf(m.id), clean(), n));
    write(kv, { ...k, troca: { id: m.id, size } }); await settle(); ok = await troca(db, files, m.id, size);
  } catch (e) { if (stop.aborted) return false; if (read(kv)?.troca) throw e; await files.drop([newOf(m.id)]).catch(() => {}); }
  write(kv, { antes: k.antes, feito: orderOf(m), falhou: k.falhou + Number(!ok) }); await settle(); return ok;
}
export const estadoLimpeza = (db: Db, kv: Kv) => { const k = read(kv); return { porLimpar: k ? db.media.all().filter((m) => m.at < k.antes && (m.kind === 'video' || m.kind === 'audio') && limpavel(m.mime) && orderOf(m) > k.feito).length : 0, falhou: k?.falhou ?? 0 }; };
