// Uma cópia mais leve de cada vídeo, para quem tem pouca rede. Faz-se aqui, uma de cada vez e sem pressa, e o original nunca se toca.
import { spawn } from 'node:child_process';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { Db } from '../core/store';
import type { MediaRow } from '../core/types';
import type { Files } from './storage';

/** Abaixo disto já é leve. */
const SMALL = 2_500_000, LIMIT = 10 * 60_000;
export const leveId = (id: string) => `${id}~leve`;
/** O próximo vídeo sem cópia: primeiro os mais novos, que são os que se estão a ver. */
export const porAliviar = (db: Db, seen: Set<string>): MediaRow | undefined => db.media.all().filter((m) => m.kind === 'video' && m.leve === undefined && m.size > SMALL && !seen.has(m.id)).sort((a, b) => b.at - a.at)[0];
/** 480 linhas no lado mais curto, sem os dados que o aparelho lá escreveu. */
function make(ffmpeg: string, from: string, to: string, cap: number, stop: AbortSignal) {
  return new Promise<void>((ok, no) => {
    const p = spawn(ffmpeg, ['-nostdin', '-v', 'error', '-protocol_whitelist', 'file,pipe', '-threads', '1', '-i', from, '-map', '0:v:0', '-map', '0:a:0?', '-sn', '-dn', '-map_metadata', '-1', '-vf', "scale=w='if(gt(iw,ih),-2,min(480,iw))':h='if(gt(iw,ih),min(480,ih),-2)',scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p",
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28', '-maxrate', '900k', '-bufsize', '1800k', '-threads', '1', '-c:a', 'aac', '-b:a', '96k', '-ac', '2', '-movflags', '+faststart', '-fs', String(cap), '-y', to], { stdio: 'ignore', signal: stop });
    const timer = setTimeout(() => p.kill('SIGKILL'), LIMIT); p.on('error', (e) => { clearTimeout(timer); no(e); }); p.on('close', (code) => { clearTimeout(timer); if (code) no(new Error('ffmpeg')); else ok(); });
  });
}
/** Devolve o tamanho da cópia, ou zero se não compensou. */
export async function alivia(ffmpeg: string, files: Files, m: MediaRow, stop: AbortSignal): Promise<number> {
  const dir = await mkdtemp(join(tmpdir(), 'lusorae-leve-')), from = join(dir, 'de'), to = join(dir, 'para.mp4');
  try {
    await pipeline(files.get(m.id) as Readable, createWriteStream(from, { flags: 'wx', mode: 0o600 }), { signal: stop }); await make(ffmpeg, from, to, m.size, stop); const { size } = await stat(to);
    // Se pouco se ganha, fica só o original. Um ficheiro cortado pelo limite também cai aqui.
    if (!size || size > m.size * 0.75) return 0; await files.drop([leveId(m.id)]); return await files.put(leveId(m.id), createReadStream(to), m.size);
  } finally { await rm(dir, { recursive: true, force: true }); }
}
