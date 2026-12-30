import { TERMS } from '../core/terms';
// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { start } from './app';
import { config } from './config';

const dir = mkdtempSync(join(tmpdir(), 'largo-porta-')), origin = 'http://rede.test', cfg = { ...config, port: 0, url: origin, dir, media: join(dir, 'media'), web: join(dir, 'web'), database: undefined, mediaInDb: false, limits: false, allowFirstAdmin: true };
let app: Awaited<ReturnType<typeof start>>;
function browser() {
  let cookie = '';
  const send = async (path: string, init: RequestInit = {}) => { const r = await fetch(`http://127.0.0.1:${app.port}${path}`, { ...init, headers: { origin, cookie, ...init.headers } }); for (const c of r.headers.getSetCookie()) cookie = c.split(';')[0]!; return r; };
  const ask = async (path: string, body?: unknown) => { const r = await send(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? null) }); return { status: r.status, data: await r.json() }; };
  return { send, auth: (n: string, b?: unknown) => ask(`/api/auth/${n}`, b), rpc: (n: string, b?: unknown) => ask(`/api/rpc/${n}`, b) };
}
const account = async (handle: string) => { const b = browser(); expect((await b.auth('register', { termsVersion: TERMS, name: 'Pessoa ' + handle, handle, birth: '1990-01-01', contact: handle + '@mail.pt', password: 'Teste seguro ' + handle })).status).toBe(200); return b; };
beforeAll(async () => { mkdirSync(cfg.web); app = await start(cfg, { deliver: async () => {} }); });
afterAll(async () => { await app?.stop(); rmSync(dir, { recursive: true, force: true }); });

it('por HTTP: sem conta só passa o que o autor abriu, incluindo os ficheiros, e fechar corta tudo', async () => {
  await account('admporta'); const a = await account('autora.p'), b = await account('outra.p'), out = browser(), png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGMQTFv1HwADzgIhJrqDlAAAAABJRU5ErkJggg==', 'base64');
  const upload = async () => (await (await a.send('/api/media?name=test.png', { method: 'POST', body: new Uint8Array(png), headers: { 'content-type': 'image/png' } })).json()).id as string, shown = await upload(), hidden = await upload();
  await a.rpc('updateSettings', { privado: false }); const p = (await a.rpc('publish', { text: 'olá', audience: 'publico', media: [{ id: shown, kind: 'foto' }] })).data.id as string;
  expect((await out.auth('openDoor', { post: p })).status).toBe(401); expect((await b.auth('openDoor', { post: p })).status).toBe(403); expect((await out.send(`/media/${shown}`)).status).toBe(404);
  const { token } = (await a.auth('openDoor', { post: p })).data as { token: string }; const seen = await out.auth('peek', { token }); expect(seen.status).toBe(200); expect(seen.data.post).toMatchObject({ id: p, text: 'olá' });
  const file = await out.send(`/media/${shown}?ver=${token}`); expect(file.status).toBe(200); expect(file.headers.get('cache-control')).toContain('no-store'); expect(Buffer.from(await file.arrayBuffer()).subarray(1, 4).toString()).toBe('PNG');
  // O token de uma publicação não abre outros ficheiros, nem a API de quem tem conta.
  expect((await out.send(`/media/${hidden}?ver=${token}`)).status).toBe(404); expect((await out.send(`/media/${shown}?ver=${'z'.repeat(32)}`)).status).toBe(404); expect((await out.rpc('getPost', { id: p })).status).toBe(401);
  await b.auth('closeDoor', { all: true }); expect((await out.auth('peek', { token })).status).toBe(200);
  await a.auth('closeDoor', { post: p }); expect((await out.auth('peek', { token })).status).toBe(404); expect((await out.send(`/media/${shown}?ver=${token}`)).status).toBe(404); expect((await a.send(`/media/${shown}`)).status).toBe(200);
}, 30_000);
