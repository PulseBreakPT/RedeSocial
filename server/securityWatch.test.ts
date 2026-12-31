// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createUser, eraseUser } from '../core/people';
import { createDb } from '../core/store';
import { TERMS } from '../core/terms';
import type { Ctx } from '../core/ctx';
import { start } from './app';
import { config } from './config';
import { internalFault, routeOf, securityWatch, WATCH, type SecuritySignal } from './securityWatch';

const env = { online: () => false, emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: () => {} };
describe('contagens', () => {
  const make = () => { const db = createDb(), got: SecuritySignal[] = []; let now = Date.now(); for (let i = 0; i < WATCH.reads + 5; i++) createUser({ db, env, me: '', now } as Ctx, { name: `Pessoa ${i}`, handle: `pessoa${i}`, id: `p${i}`, birth: '1990-01-01' }); return { db, got, watch: securityWatch(db, (s) => got.push(s), () => now), pass: (ms: number) => { now += ms; } }; };
  const people = (from: number, to: number) => ({ items: Array.from({ length: to - from }, (_, i) => ({ who: { id: `p${from + i}` } })) });
  it('mil registos diferentes dão um alerta só; repetir a mesma página não soma', () => {
    const w = make(); for (let i = 0; i < 50; i++) w.watch.read('p0', people(0, 40)); expect(w.got).toEqual([]);
    w.watch.read('p0', people(0, WATCH.reads)); w.watch.read('p0', people(0, WATCH.reads)); expect(w.got).toEqual([{ kind: 'leitura', user: 'p0', count: WATCH.reads }]);
    w.pass(WATCH.window); w.watch.read('p0', people(0, WATCH.reads)); expect(w.got).toHaveLength(2);
  });
  it('identificadores que não são registos de ninguém não contam', () => { const w = make(); w.watch.read('p0', Array.from({ length: 5000 }, (_, i) => ({ id: `terra-${i}` }))); expect(w.got).toEqual([]); });
  it('pedidos recusados e entradas travadas avisam uma vez por janela', () => {
    const w = make(); for (let i = 0; i < WATCH.denied * 2; i++) w.watch.denied('p1'); for (let i = 0; i < WATCH.logins * 2; i++) w.watch.login();
    expect(w.got).toEqual([{ kind: 'recusas', user: 'p1', count: WATCH.denied }, { kind: 'entrada', count: WATCH.logins }]);
  });
});
it('o registo interno diz onde falhou, sem a mensagem nem identificadores', () => {
  const s = internalFault(new TypeError('dados de ana@mail.pt'), '/media/md-privado?ver=abc', 'r1'), v = JSON.parse(s);
  expect(v).toMatchObject({ ref: 'r1', rota: '/media', erro: 'TypeError' }); expect(v.onde[0]).toContain('securityWatch.test'); expect(s).not.toMatch(/ana@mail|md-privado|abc/); expect(routeOf('/api/rpc/getMe?x=1')).toBe('/api/rpc/getMe');
});

const dir = mkdtempSync(join(tmpdir(), 'lusorae-vigia-')), origin = 'http://rede.test';
let app: Awaited<ReturnType<typeof start>>; const mails: string[][] = [];
const send = async (path: string, body: unknown, cookie = '') => { const r = await fetch(`http://127.0.0.1:${app.port}${path}`, { method: 'POST', headers: { origin, cookie, 'content-type': 'application/json' }, body: JSON.stringify(body) }); return { status: r.status, retry: r.headers.get('retry-after'), cookie: r.headers.getSetCookie()[0]?.split(';')[0] ?? cookie, data: await r.json() }; };
const join_ = (handle: string) => send('/api/auth/register', { termsVersion: TERMS, name: `Pessoa ${handle}`, handle, birth: '1990-01-01', contact: `${handle}@mail.pt`, password: `Teste seguro ${handle}` });
beforeAll(async () => { mkdirSync(join(dir, 'web')); vi.spyOn(console, 'warn').mockImplementation(() => {}); app = await start({ ...config, port: 0, url: origin, dir, media: join(dir, 'media'), web: join(dir, 'web'), database: undefined, mediaInDb: false, limits: true, allowFirstAdmin: true, admin: 'chefe@mail.pt' }, { deliver: async (...a) => { mails.push(a.slice(0, 3) as string[]); } }); });
afterAll(async () => { await app?.stop(); rmSync(dir, { recursive: true, force: true }); vi.restoreAllMocks(); });
it('trava ao sexto palpite por minuto, avisa a equipa e nunca mostra o alerta à própria conta', async () => {
  await join_('chefe'); for (let i = 0; i < 7; i++) expect((await send('/api/auth/login', { who: 'chefe', password: 'Teste seguro chefe' })).status).toBe(200);
  const b = await join_('curioso'); const boss = app.db.users.by('handle', 'chefe')[0]!, who = app.db.users.by('handle', 'curioso')[0]!; app.db.users.patch(boss.id, { role: 'admin' });
  const tries: number[] = []; const guess = async (i: number) => (await send('/api/auth/login', { who: 'chefe', password: `palpite ${i}` })).status;
  for (let i = 0; i < 5; i++) tries.push(await guess(i)); for (let i = 5; i < 5 + WATCH.logins; i += 6) tries.push(...await Promise.all([0, 1, 2, 3, 4, 5].map((k) => guess(i + k))));
  expect(tries.slice(0, 5)).toEqual([403, 403, 403, 403, 403]); expect(new Set(tries.slice(5))).toEqual(new Set([429]));
  for (let i = 0; i < WATCH.denied; i++) await send('/api/rpc/getPost', { id: `p-${i}` }, b.cookie);
  await app.settle();
  const rows = app.db.opsRecords.by('kind', 'seguranca'); expect(rows.map((r) => r.category).sort()).toEqual(['sinal:entrada', `sinal:recusas:${who.id}`]);
  expect(rows.every((r) => !r.owner && r.priority === 'alta')).toBe(true); expect(app.db.notices.by('user', boss.id).filter((n) => n.href.includes('ver=seguranca'))).toHaveLength(2); expect(app.db.notices.by('user', who.id).some((n) => n.href.includes('seguranca'))).toBe(false);
  const out = mails.filter((m) => m[1]!.startsWith('Alerta de segurança')); expect(out).toHaveLength(1); expect(out[0]![0]).toBe('chefe@mail.pt'); expect(out[0]!.join()).not.toContain('curioso');
  // Apagar a conta leva também o alerta sobre ela.
  eraseUser({ db: app.db, env, me: 'sistema', now: Date.now() } as Ctx, who.id); expect(app.db.opsRecords.by('kind', 'seguranca').map((r) => r.category)).toEqual(['sinal:entrada']);
}, 60_000);
it('não há porta para avisos de pagamento: um «paguei» inventado não chega a lado nenhum', async () => {
  for (const path of ['/api/webhook', '/api/webhooks/stripe', '/api/pagamentos', '/api/rpc/upgrade', '/api/rpc/webhook']) { const r = await send(path, { type: 'checkout.session.completed', plan: 'pro' }); expect([401, 404], path).toContain(r.status); }
});

it('bater a portas-isco (/.env, /.git) dá um aviso de sondagem, sem endereço', () => {
  const db = createDb(), got: SecuritySignal[] = []; const w = securityWatch(db, (s) => got.push(s));
  for (let i = 0; i < WATCH.probes * 2; i++) w.probe();
  expect(got).toEqual([{ kind: 'sondagem', count: WATCH.probes }]);
});
