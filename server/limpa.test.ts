// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { afterAll, describe, expect, it } from 'vitest';
import { createVault } from '../core/auth';
import { sniff } from '../core/files';
import { createDb } from '../core/store';
import type { MediaRow } from '../core/types';
import { inicia, estadoLimpeza, limpa, limpaAntigo, porLimpar, varreRestos } from './limpa';
import { findFfmpeg } from './nudez';
import { disk } from './storage';

const ffmpeg = findFfmpeg(), dir = mkdtempSync(join(tmpdir(), 'limpa-teste-')); afterAll(() => rmSync(dir, { recursive: true, force: true }));
// Coordenadas inventadas, no meio do mar.
const PLACE = '+10.0000-030.0000/', MARKS = ['10.0000', 'APARELHO-FICTICIO', 'NOME-FICTICIO'];
const make = (name: string, video: boolean, codecs: string[]) => {
  const to = join(dir, name), r = spawnSync(ffmpeg!, ['-v', 'error', ...(video ? ['-f', 'lavfi', '-i', 'testsrc2=s=320x180:d=1'] : []), '-f', 'lavfi', '-i', 'sine=d=1', ...codecs, '-metadata', `location=${PLACE}`, '-metadata', `location-eng=${PLACE}`, '-metadata', `comment=${PLACE}`, '-metadata', 'title=NOME-FICTICIO', '-metadata', 'artist=APARELHO-FICTICIO', '-metadata:s:a', 'title=NOME-FICTICIO', '-movflags', 'use_metadata_tags', '-y', to], { encoding: 'utf8' });
  expect(r.stderr).toBe(''); return readFileSync(to);
};
const clean = (body: Buffer, declared = '', max = body.length) => { const { mime } = sniff(body, declared); return limpa(ffmpeg!, Readable.from([body]), { mime, head: body, max }, async (read) => { const all: Buffer[] = []; for await (const b of read()) all.push(b as Buffer); return Buffer.concat(all); }); };
const probe = (b: Buffer) => { const p = join(dir, 'ver'); writeFileSync(p, b); return spawnSync(ffmpeg!, ['-i', p, '-f', 'null', '-'], { encoding: 'utf8' }).stderr; };
const left = () => readdirSync(tmpdir()).filter((n) => n.startsWith('lusorae-limpa-'));
const H264 = ['-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac'];

describe.runIf(!!ffmpeg)('vídeo e áudio sem os dados do aparelho', () => {
  it.each([
    ['a.mp4', true, H264, ''], ['a.mov', true, [...H264.slice(0, 6), '-c:a', 'pcm_s16le'], ''], ['a.webm', true, ['-c:v', 'libvpx', '-c:a', 'libopus'], ''],
    ['a.m4a', false, ['-c:a', 'aac'], 'audio/mp4'], ['b.webm', false, ['-c:a', 'libopus'], 'audio/webm'], ['a.ogg', false, ['-c:a', 'libopus'], ''], ['a.mp3', false, ['-c:a', 'libmp3lame'], ''], ['a.wav', false, [], ''],
  ] as const)('%s perde a localização e continua a tocar', async (name, video, codecs, declared) => {
    const was = make(name, video, [...codecs]); expect(MARKS.some((m) => was.includes(m)), 'o original tem de trazer os dados').toBe(true);
    const out = await clean(was, declared); for (const m of MARKS) expect(out.includes(m), m).toBe(false);
    expect(sniff(out, declared)).toEqual(sniff(was, declared)); const seen = probe(out); expect(seen).toMatch(/Audio:/); expect(/Video:/.test(seen)).toBe(video); expect(seen).toMatch(/Duration: 00:00:0[01]/);
  }, 30_000);
  it('um vídeo ao alto continua ao alto', async () => {
    const flat = join(dir, 'flat.mp4'), up = join(dir, 'up.mp4'); writeFileSync(flat, make('flat0.mp4', true, H264));
    expect(spawnSync(ffmpeg!, ['-v', 'error', '-display_rotation', '90', '-i', flat, '-c', 'copy', '-y', up]).status).toBe(0);
    const was = readFileSync(up); expect(probe(was)).toMatch(/rotation of 90/); expect(probe(await clean(was))).toMatch(/rotation of 90/);
  }, 30_000);
  it('o que não se consegue limpar não passa, e não fica nada no disco', async () => {
    const good = make('c.mp4', true, H264), before = left().length;
    await expect(clean(Buffer.concat([good.subarray(0, 40), Buffer.from('estragado')]))).rejects.toThrow(); await expect(clean(good, '', -256 * 1024 + 100)).rejects.toThrow(); expect(left()).toHaveLength(before);
  }, 30_000);
  it('trata dos antigos um a um, acaba uma troca interrompida e não perde nenhum', async () => {
    const store = join(dir, 'm'); mkdirSync(store); const files = disk(store), db = createDb(), kv = createVault().kv, body = make('d.mp4', true, H264), stop = new AbortController().signal, settle = async () => {};
    const row = (id: string, at: number, more: Partial<MediaRow> = {}): MediaRow => ({ id, owner: 'ana', kind: 'video', mime: 'video/mp4', name: '', size: body.length, at, ...more });
    for (const m of [row('um', 1), row('dois', 2), row('mau', 3), row('ficheiro', 4, { kind: 'ficheiro' }), row('novo', 99)]) { db.media.put(m); await files.put(m.id, Readable.from([m.id === 'mau' ? Buffer.from('não é vídeo') : body]), 1e9); }
    inicia(kv, 50); inicia(kv, 1000); const all = async (id: string) => { const out: Buffer[] = []; for await (const b of files.get(id)) out.push(b as Buffer); return Buffer.concat(out); };
    expect(porLimpar(db, kv)?.id).toBe('um'); expect(await limpaAntigo(ffmpeg!, db, kv, files, db.media.get('um')!, settle, stop)).toBe(true);
    const got = await all('um'); expect(got.includes('10.0000')).toBe(false); expect(db.media.get('um')!.size).toBe(got.length); expect(await files.size('um~limpo')).toBeUndefined();
    // Caiu depois de apagar o original e antes de guardar o novo.
    await files.put('dois~limpo', Readable.from([got]), 1e9); await files.drop(['dois']); const mark = JSON.parse(kv.get('limpeza-media')!.value); kv.put({ id: 'limpeza-media', value: JSON.stringify({ ...mark, troca: { id: 'dois', size: got.length } }) });
    await limpaAntigo(ffmpeg!, db, kv, files, db.media.get('dois')!, settle, stop); expect((await all('dois')).equals(got)).toBe(true); expect(await files.size('dois~limpo')).toBeUndefined();
    await limpaAntigo(ffmpeg!, db, kv, files, porLimpar(db, kv)!, settle, stop); expect(porLimpar(db, kv)?.id).toBe('mau');
    expect(await limpaAntigo(ffmpeg!, db, kv, files, db.media.get('mau')!, settle, stop)).toBe(false); expect((await all('mau')).toString()).toBe('não é vídeo');
    expect(porLimpar(db, kv)).toBeUndefined(); expect(estadoLimpeza(db, kv)).toEqual({ porLimpar: 0, falhou: 1 }); expect((await all('novo')).equals(body)).toBe(true);
  }, 60_000);
});
it('só varre os restos antigos e só os nossos', () => {
  const base = join(dir, 'tmp'); mkdirSync(base); for (const n of ['lusorae-limpa-AAAAAA', 'lusorae-leve-BBBBBB', 'lusorae-limpa-CCCCCC', 'outra-coisa']) mkdirSync(join(base, n));
  const old = new Date(Date.now() - 2 * 36e5); for (const n of ['lusorae-limpa-AAAAAA', 'lusorae-leve-BBBBBB', 'outra-coisa']) utimesSync(join(base, n), old, old);
  expect(varreRestos(Date.now(), base)).toBe(2); expect(readdirSync(base).sort()).toEqual(['lusorae-limpa-CCCCCC', 'outra-coisa']);
});
