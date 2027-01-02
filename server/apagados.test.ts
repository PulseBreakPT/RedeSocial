// @vitest-environment node
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { appendFileSync, chmodSync, cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { TERMS } from '../core/terms';
import { start } from './app';
import { apagadosConfig } from './apagados';
import { config } from './config';
import { disco, cabe } from './espaco';
import { findFfmpeg } from './nudez';

const root = mkdtempSync(join(tmpdir(), 'apagados-')); chmodSync(root, 0o700); afterAll(() => rmSync(root, { recursive: true, force: true }));
const ORIGIN = 'http://rede.test', key = randomBytes(32).toString('hex'), ffmpeg = findFfmpeg();
let used: number | undefined;
const setup = (name: string, more: object = {}) => { const dir = join(root, name); mkdirSync(join(dir, 'web'), { recursive: true }); return { ...config, production: false, database: undefined, mediaInDb: false, port: 0, bindHost: '127.0.0.1', url: ORIGIN, dir, media: join(dir, 'media'), web: join(dir, 'web'), limits: false, ...more }; };
const open = (cfg: ReturnType<typeof setup>) => start(cfg as never, { deliver: async () => {}, nudez: undefined, discoUsado: async () => used });
type App = Awaited<ReturnType<typeof open>>;
function person(app: () => App) {
  let jar = ''; const send = async (path: string, init: RequestInit = {}) => { const r = await fetch(`http://127.0.0.1:${app().port}${path}`, { ...init, headers: { origin: ORIGIN, cookie: jar, ...init.headers as Record<string, string> } }); for (const c of r.headers.getSetCookie()) jar = c.split(';')[0]!; return r; };
  const post = async (path: string, body?: unknown) => { const r = await send(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? null) }), j = await r.json() as { id: string; user: string; error: string }; if (!r.ok) throw new Error(j.error); return j; };
  return { send, rpc: (n: string, i?: unknown) => post(`/api/rpc/${n}`, i), auth: (n: string, i?: unknown) => post(`/api/auth/${n}`, i), up: async (body: Buffer, type: string, name = 'x', extra = '') => { const r = await send(`/api/media?name=${name}${extra}`, { method: 'POST', body: new Uint8Array(body), headers: { 'content-type': type } }); return { status: r.status, ...(await r.json() as { id: string; kind: string; size: number; error?: string }) }; } };
}
const join2 = async (app: () => App, h: string) => { const b = person(app); const { user } = await b.auth('register', { termsVersion: TERMS, name: h, handle: h, birth: '1990-01-01', contact: `${h}@example.invalid`, password: `segredo-sintetico-${h}` }); return { ...b, user }; };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGMQTFv1HwADzgIhJrqDlAAAAABJRU5ErkJggg==', 'base64');

describe('repor uma cópia antiga não traz de volta o que se apagou', () => {
  it('contas, publicações, comentários, histórias, mensagens, audiências e bloqueios', async () => {
    const priv = join(root, 'diario'); mkdirSync(priv, { mode: 0o700 }); const on = { erasureDir: priv, erasureKey: key }, cfg = setup('a', { ...on, erasureInit: true }), again = { ...cfg, erasureInit: false }; let app = await open(cfg);
    const ana = await join2(() => app, 'ana'), rui = await join2(() => app, 'rui'), eva = await join2(() => app, 'eva'), write = async (text: string) => (await ana.rpc('publish', { text, audience: 'publico', media: [] })).id;
    const closed = await write('fecha'), gone = await write('apaga'), stays = await write('fica'), reopened = await write('abre'), note = (await ana.rpc('comment', { post: stays, text: 'comentário' })).id, story = (await ana.rpc('addStory', { text: 'história', tone: 0, audience: 'publico', stickers: [] })).id;
    await ana.rpc('setFriend', { who: rui.user, on: true }); await rui.rpc('setFriend', { who: ana.user, on: true }); await ana.rpc('setFriend', { who: eva.user, on: true }); await eva.rpc('setFriend', { who: ana.user, on: true });
    const chat = (await ana.rpc('openChat', { who: eva.user })).id, said = (await ana.rpc('sendMessage', { chat, text: 'mensagem' })).id;
    await app.stop(); const copy = join(root, 'copia'); cpSync(cfg.dir, copy, { recursive: true });
    app = await open(again);
    await ana.rpc('editPost', { id: closed, audience: 'eu' }); await ana.rpc('editPost', { id: reopened, audience: 'eu' }); await ana.rpc('editPost', { id: reopened, audience: 'publico' }); await ana.rpc('deletePost', { id: gone }); await ana.rpc('deleteComment', { id: note }); await ana.rpc('deleteStory', { id: story }); await ana.rpc('deleteMessage', { id: said, all: true }); await eva.rpc('block', { who: ana.user, on: true });
    await rui.auth('deleteAccount', { proof: 'segredo-sintetico-rui', handle: 'rui' }); expect(app.db.users.has(rui.user)).toBe(false);
    await app.stop(); const logs = readdirSync(priv).map((n) => readFileSync(join(priv, n), 'utf8')).join(); for (const k of [rui.user, closed, gone, said]) expect(logs.includes(k), 'o diário não diz de quem é').toBe(false);
    // Arrancar outra vez com a base certa não muda nada.
    app = await open(again); expect(app.db.posts.get(reopened)!.audience).toBe('publico'); expect(app.db.posts.get(stays)!.status).toBe('publicado'); await app.stop();
    // Agora a cópia antiga, com tudo ainda lá dentro.
    rmSync(cfg.dir, { recursive: true }); cpSync(copy, cfg.dir, { recursive: true }); app = await open(again);
    expect(app.db.users.has(rui.user)).toBe(false); expect(app.vault.creds.has(rui.user)).toBe(false); expect(app.vault.sessions.by('user', rui.user)).toEqual([]);
    expect(app.db.posts.get(closed)!.audience).toBe('eu'); expect(app.db.posts.has(gone)).toBe(false); expect(app.db.comments.has(note)).toBe(false); expect(app.db.stories.has(story)).toBe(false); expect(JSON.stringify(app.db.messages.get(said))).not.toContain('mensagem'); expect(app.db.edges.has(`bloqueia:${eva.user}>${ana.user}`)).toBe(true);
    expect(app.db.posts.get(reopened)!.audience).toBe('publico'); expect(app.db.posts.get(stays)!.text).toBe('fica'); await app.stop();
    // Sem o diário, ou com ele estragado, não abre; e não se recomeça do zero por engano.
    const log = join(priv, 'recolhas.v1'), was = readFileSync(log); writeFileSync(log, Buffer.concat([Buffer.from('x'), was.subarray(1)])); await expect(open(again)).rejects.toThrow(/falta ou está alterado/);
    writeFileSync(log, was); appendFileSync(log, 'meia-linha'); app = await open(again); await app.stop();
    rmSync(priv, { recursive: true }); mkdirSync(priv, { mode: 0o700 }); await expect(open(cfg)).rejects.toThrow(/falta ou está alterado/);
  }, 60_000);
  it('a configuração só aceita as duas peças e uma chave própria', () => {
    expect(apagadosConfig(undefined, undefined, false)).toBeUndefined(); expect(() => apagadosConfig('/x', undefined, false)).toThrow(); expect(() => apagadosConfig('/x', 'curta', false)).toThrow(); expect(() => apagadosConfig('/x', key, false, [key.toUpperCase()])).toThrow(/não pode repetir/);
  });
});
describe('espaço em disco', () => {
  it('mede o disco mais cheio, guarda a resposta e não bloqueia quando não sabe', async () => {
    let n = 0; const at = disco(['a', 'b', 'c'], async (d) => { n++; if (d === 'c') throw new Error(); return d === 'a' ? 0.5 : 0.9; }); expect(await at(100_000)).toBe(0.9); expect(await at(110_000)).toBe(0.9); expect(n).toBe(3); await at(140_000); expect(n).toBe(6);
    expect(() => cabe(undefined, true)).not.toThrow(); expect(() => cabe(0.84, true)).not.toThrow(); expect(() => cabe(0.85, true)).toThrow(); expect(() => cabe(0.94, false)).not.toThrow(); expect(() => cabe(0.95, false)).toThrow();
  });
  it('com o disco cheio param primeiro os ficheiros grandes, e escrever nunca pára; a localização de um vídeo não fica guardada', async () => {
    const app = await open(setup('b')), ana = await join2(() => app, 'ana'), video = join(root, 'v.mp4');
    try {
      used = 0.9; expect((await ana.up(Buffer.from('texto solto'), 'text/plain', 'x.txt')).status).toBe(429); expect((await ana.up(PNG, 'image/png')).status).toBe(200);
      used = 0.96; expect((await ana.up(PNG, 'image/png')).status).toBe(429); expect((await ana.rpc('publish', { text: 'continua', audience: 'publico', media: [] })).id).toBeTruthy();
      used = undefined; expect((await ana.up(Buffer.from('\0\0\0\x1cftypavif\0\0\0\0avifmif1miafMA1B'), 'image/avif')).status).toBe(400); expect((await ana.up(Buffer.from('\0\0\0\x18ftypheic\0\0\0\0mif1heic'), 'image/heic')).status).toBe(400);
      expect((await ana.up(Buffer.from('\0\0\0\x18ftypisom\0\0\0\0isomiso2 estragado'), 'video/mp4')).status).toBe(400); expect(app.db.media.all().filter((m) => m.kind === 'video')).toEqual([]);
      if (ffmpeg) {
        expect(spawnSync(ffmpeg, ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=160x90:d=1', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-metadata', 'location=+10.0000-030.0000/', '-movflags', 'use_metadata_tags', video]).status).toBe(0);
        const body = readFileSync(video); expect(body.includes('10.0000')).toBe(true); const m = await ana.up(body, 'video/mp4', 'x.mp4'); expect(m).toMatchObject({ status: 200, kind: 'video' });
        const got = Buffer.from(await (await ana.send(`/media/${m.id}`)).arrayBuffer()); expect(got.includes('10.0000')).toBe(false); expect(got.length).toBe(m.size);
        const raw = await ana.up(body, 'video/mp4', 'x.mp4', '&ficheiro=1'); expect(Buffer.from(await (await ana.send(`/media/${raw.id}`)).arrayBuffer()).equals(body), 'quem envia como ficheiro manda o original').toBe(true);
      }
    } finally { used = undefined; await app.stop(); }
  }, 60_000);
});
