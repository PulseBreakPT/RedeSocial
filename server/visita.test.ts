import { TERMS } from '../core/terms';
// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { start } from './app';
import { config } from './config';

const dir = mkdtempSync(join(tmpdir(), 'largo-visita-')), origin = 'http://rede.test', secret = 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres', cfg = { ...config, port: 0, url: origin, dir, media: join(dir, 'media'), web: join(dir, 'web'), database: undefined, mediaInDb: false, limits: false, allowFirstAdmin: true, turn: { urls: ['turn:turn.example.invalid:3478'], sharedSecret: secret } };
let app: Awaited<ReturnType<typeof start>>;
function browser() {
  let cookie = '';
  const ask = async (path: string, body?: unknown) => { const r = await fetch(`http://127.0.0.1:${app.port}${path}`, { method: 'POST', headers: { origin, cookie, 'content-type': 'application/json' }, body: JSON.stringify(body ?? null) }); for (const c of r.headers.getSetCookie()) cookie = c.split(';')[0]!; return { status: r.status, data: await r.json() }; };
  return { auth: (n: string, b?: unknown) => ask(`/api/auth/${n}`, b), rpc: (n: string, b?: unknown) => ask(`/api/rpc/${n}`, b) };
}
beforeAll(async () => { mkdirSync(cfg.web); app = await start(cfg, { deliver: async () => {} }); });
afterAll(async () => { await app?.stop(); rmSync(dir, { recursive: true, force: true }); });

it('por HTTP: sem sessão entra-se numa chamada só pela ligação aberta, e as credenciais de ligação só vêm depois de entrar', async () => {
  const a = browser(), out = browser(), key = 'k'.repeat(32); expect((await a.auth('register', { termsVersion: TERMS, name: 'Ana', handle: 'ana.visita', birth: '1990-01-01', contact: 'ana.visita@mail.pt', password: 'Teste seguro ana' })).status).toBe(200);
  const { code } = (await a.rpc('makeCallLink', { title: 'Reunião', video: false })).data, { token } = (await a.rpc('openCallLink', { code, on: true })).data, room = (await a.rpc('enterCallLink', { code, peer: 'peer-ana' })).data.id as string;
  expect((await out.auth('visit', { token })).data).toMatchObject({ kind: 'chamada', n: 1 }); expect((await out.auth('visit', { token: 'z'.repeat(32) })).status).toBe(404); expect((await out.rpc('getRoom', { id: room })).status).toBe(401);
  const beat = { token, key, name: 'Rita', adult: true, peer: 'peer-rita', mic: true, cam: false, ack: 0, send: [] }, wait = await out.auth('visitPulse', beat); expect(wait.data.state).toBe('espera'); expect(wait.data.ice).toBeUndefined(); expect(wait.data.members).toBeUndefined();
  const knocking = (await a.rpc('getRoom', { id: room })).data.knocking as { id: string }[]; expect(knocking).toHaveLength(1); expect(JSON.stringify(knocking)).not.toContain(key); await a.rpc('roomGuest', { id: room, guest: knocking[0]!.id, do: 'entrar' });
  const inside = await out.auth('visitPulse', beat); expect(inside.data.state).toBe('dentro'); const turn = (inside.data.ice as { credential?: string }[]).find((s) => s.credential); expect(turn).toBeTruthy(); expect(JSON.stringify(inside.data)).not.toContain(secret);
  expect((await out.auth('visitLeave', { token, key })).status).toBe(200); expect((await a.rpc('getRoom', { id: room })).data.members).toHaveLength(1);
});
