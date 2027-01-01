// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { afterAll, expect, it } from 'vitest';
import { createDb } from '../core/store';
import type { MediaRow } from '../core/types';
import { alivia, leveId, porAliviar } from './leve';
import { findFfmpeg } from './nudez';
import { disk } from './storage';

const dir = mkdtempSync(join(tmpdir(), 'leve-')); mkdirSync(join(dir, 'm')); afterAll(() => rmSync(dir, { recursive: true, force: true })); const ffmpeg = findFfmpeg();
const row = (id: string, more: Partial<MediaRow> = {}): MediaRow => ({ id, owner: 'ana', kind: 'video', mime: 'video/mp4', name: '', size: 9e6, at: 1, ...more });
it('escolhe só vídeos pesados ainda sem cópia, os mais novos primeiro', () => {
  const db = createDb(); for (const m of [row('velho'), row('novo', { at: 9 }), row('leve', { size: 1000, at: 20 }), row('feito', { leve: 5, at: 20 }), row('nada', { leve: 0, at: 20 }), row('foto', { kind: 'foto', at: 20 })]) db.media.put(m);
  const seen = new Set<string>(); expect(porAliviar(db, seen)?.id).toBe('novo'); seen.add('novo'); expect(porAliviar(db, seen)?.id).toBe('velho'); seen.add('velho'); expect(porAliviar(db, seen)).toBeUndefined();
});
it.runIf(!!ffmpeg)('faz uma cópia mais pequena a 480 linhas e não toca no original', async () => {
  const from = join(dir, 'a.mp4'); expect(spawnSync(ffmpeg!, ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=1280x720:d=2', '-c:v', 'libx264', '-crf', '10', '-preset', 'ultrafast', from]).status).toBe(0);
  const files = disk(join(dir, 'm')), body = readFileSync(from); await files.put('v', Readable.from([body]), 1e9); const n = await alivia(ffmpeg!, files, row('v', { size: statSync(from).size }), new AbortController().signal);
  expect(n).toBeGreaterThan(0); expect(n).toBeLessThan(body.length * 0.75); expect(await files.size('v')).toBe(body.length); const out = join(dir, 'b.mp4'), parts: Buffer[] = []; for await (const k of files.get(leveId('v'))) parts.push(k as Buffer); writeFileSync(out, Buffer.concat(parts));
  expect(spawnSync(ffmpeg!, ['-i', out], { encoding: 'utf8' }).stderr).toMatch(/h264.*[ ,]854x480|852x480/);
}, 30_000);
it.runIf(!!ffmpeg)('o que não é vídeo falha sem deixar nada para trás', async () => { const files = disk(join(dir, 'm')); await files.put('x', Readable.from([Buffer.from('nada')]), 100); await expect(alivia(ffmpeg!, files, row('x'), new AbortController().signal)).rejects.toThrow(); expect(await files.size(leveId('x'))).toBeUndefined(); });
