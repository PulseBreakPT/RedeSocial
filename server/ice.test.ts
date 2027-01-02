import { TERMS } from '../core/terms';
// @vitest-environment node
import { createHmac } from 'node:crypto';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { start } from './app';
import { config } from './config';
import { publicIce, sessionIce, stunFrom, turnConfig, TURN_TTL_SECONDS } from './ice';

const secret = 'synthetic-turn-' + 'x'.repeat(32), clientId = 'user-test-opaque', fakeLegacy = 'legacy-' + 'x'.repeat(32), publicServers = [{ urls: 'stun:127.0.0.1:3478' }, { urls: 'turn:127.0.0.1:3478', username: 'legacy', credential: fakeLegacy }];
const turn = turnConfig('turn:127.0.0.1:3478,turns:127.0.0.1:5349?transport=tcp', secret)!;
describe('TURN privado e temporário', () => {
  it('só expõe STUN a pedidos anónimos e nunca credenciais estáticas', () => {
    expect(publicIce(publicServers)).toEqual([{ urls: 'stun:127.0.0.1:3478' }]);
    expect(sessionIce(publicServers, turn, undefined, Date.UTC(2026, 11, 25))).toEqual(publicIce(publicServers));
    expect(sessionIce(publicServers, undefined, clientId, Date.UTC(2026, 11, 25))).toEqual(publicIce(publicServers));
  });
  it('exige configuração completa, segredo forte e endereços válidos', () => {
    expect(turnConfig('turn:127.0.0.1:3478')).toBeUndefined();
    expect(turnConfig('turn:127.0.0.1:3478', 'curta')).toBeUndefined();
    expect(turnConfig('https://evil.invalid', secret)).toBeUndefined();
    expect(turnConfig('turn:user:pass@evil.invalid:3478', secret)).toBeUndefined();
    expect(turnConfig('turn:127.0.0.1:65536', secret)).toBeUndefined();
  });
  it('assina autenticação temporária coturn com prazo e identificador opaco', () => {
    const at = Date.UTC(2026, 11, 25), item = sessionIce(publicServers, turn, clientId, at).at(-1)!;
    expect(Number(item.username!.split(':')[0])).toBe(Math.floor(at / 1000) + TURN_TTL_SECONDS);
    expect(item.credential).toBe(createHmac('sha1', secret).update(item.username!).digest('base64'));
    expect(item.username).not.toContain(clientId);
    expect(JSON.stringify(item)).not.toContain(secret);
    expect(sessionIce(publicServers, turn, clientId, at + 1000).at(-1)!.credential).not.toBe(item.credential);
    expect(sessionIce(publicServers, turn, 'outro', at).at(-1)!.username).not.toBe(item.username);
  });
  it('o STUN é o do nosso próprio TURN e, sem ele, não há nenhum de terceiros', () => {
    expect(stunFrom(turn)).toEqual([{ urls: 'stun:127.0.0.1:3478' }]); expect(stunFrom(turnConfig('turn:a.pt:3478?transport=udp', secret))).toEqual([{ urls: 'stun:a.pt:3478' }]);
    expect(stunFrom(undefined)).toEqual([]); expect(JSON.stringify(config.ice)).not.toContain('google');
  });
  it('o endpoint real só fornece TURN temporário a uma sessão ativa', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'largo-turn-')), web = join(dir, 'web'), ORIGIN = 'http://largo.test'; mkdirSync(web); writeFileSync(join(web, 'index.html'), 'simulação');
    const app = await start({ ...config, port: 0, url: ORIGIN, dir, web, media: join(dir, 'media'), database: undefined, mediaInDb: false, limits: false, allowFirstAdmin: false, ice: publicServers, turn }, { deliver: async () => {} });
    const url = `http://127.0.0.1:${app.port}`; let jar = '';
    const auth = async (op: string, value?: unknown) => { const response = await fetch(`${url}/api/auth/${op}`, { method: 'POST', headers: { origin: ORIGIN, 'content-type': 'application/json', cookie: jar }, body: JSON.stringify(value ?? null) }); const cookie = response.headers.getSetCookie().at(0); if (cookie) jar = cookie.split(';')[0]!; expect(response.ok).toBe(true); return response.json(); };
    try {
      const anon = await auth('state'); expect(anon.methods.ice).toEqual(publicIce(publicServers));
      await auth('register', { termsVersion:TERMS, name: 'Pessoa teste TURN', handle: 'turnteste', birth: '1990-01-01', contact: 'turn@mail.pt', password: 'Teste-expiracao-938' });
      const logged = await auth('state'); expect(logged.methods.ice).toHaveLength(2); expect(logged.methods.ice[1].credential).toBe(createHmac('sha1', secret).update(logged.methods.ice[1].username).digest('base64'));
      expect(JSON.stringify(logged)).not.toContain(secret); expect(JSON.stringify(logged)).not.toContain(fakeLegacy);
      app.db.users.patch(logged.me, { status: 'suspensa', until: Date.now() + 60_000 }); expect((await auth('state')).methods.ice).toEqual(publicIce(publicServers));
      await auth('logout'); expect((await auth('state')).methods.ice).toEqual(publicIce(publicServers));
    } finally { await app.stop(); rmSync(dir, { recursive: true, force: true }); }
  });
});
