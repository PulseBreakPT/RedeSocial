import { describe, expect, it } from 'vitest';
import type { Ctx, Env } from './ctx';
import { call, type In, type OpName, type Out } from './index';
import { createUser } from './people';
import { createDb } from './store';
import { approvalsIn } from './duas';
import { disposable } from '../server/disposable';
import { DAY } from './text';

const T0 = Date.UTC(2026, 11, 10, 12), nil = undefined as never;
function world() {
  const db = createDb(); let now = T0; const kv = new Map<string, { id: string; value: string }>();
  const box = { all: () => [...kv.values()], put: (r: { id: string; value: string }) => { kv.set(r.id, r); }, del: (id: string) => { kv.delete(id); } };
  const env: Env = { online: () => false, emit: () => {}, push: () => {}, dropMedia: () => {}, limits: true, after: () => {}, signOut: () => 0, approvals: approvalsIn(box) } as unknown as Env;
  const ctx = (me: string): Ctx => ({ db, env, me, now });
  const as = <K extends OpName>(me: string, name: K, input: In<K>) => { now += 1000; return call(ctx(me), name, input) as Promise<Out<K>>; };
  for (const h of ['ana', 'bea', 'rui', 'gil', ...Array.from({ length: 12 }, (_, i) => `mem${i}`)]) createUser(ctx(''), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth: '1990-05-05', id: h });
  db.users.patch('ana', { role: 'admin' }); db.users.patch('bea', { role: 'admin' });
  return { db, ctx, as, old: (u: string) => db.users.patch(u, { at: now - 8 * DAY }) };
}
const pub = (text: string) => ({ text, audience: 'publico' as const, media: [] });
const links = (n: number) => Array.from({ length: n }, (_, i) => `https://sitio${i}.exemplo`).join(' ');
const calls = (n: number) => Array.from({ length: n }, (_, i) => `@mem${i}`).join(' ');

describe('emails de caixas temporárias', () => {
  it('reconhece descartáveis e deixa passar os normais, incluindo subdomínios', () => {
    expect(disposable('x@mailinator.com')).toBe(true);
    expect(disposable('x@qualquer.coisa.mailinator.com')).toBe(true);
    expect(disposable('tiago@gmail.com')).toBe(false);
    expect(disposable('alguem@sapo.pt')).toBe(false);
  });
});

describe('conta nova com menos força', () => {
  it('trava demasiadas ligações e menções a estranhos, mas não a conversa normal', async () => {
    const w = world();
    await expect(w.as('rui', 'publish', pub(links(6))), 'ligações').rejects.toMatchObject({ code: 'limite' });
    await expect(w.as('rui', 'publish', pub(calls(11))), 'menções').rejects.toMatchObject({ code: 'limite' });
    const ok = await w.as('rui', 'publish', pub('Bom dia a todos.')); expect(ok.id).toBeTruthy();
  });
  it('uma conta com mais de uma semana já não leva estes tetos', async () => {
    const w = world(); w.old('rui');
    const ok = await w.as('rui', 'publish', pub(links(6))); expect(ok.id).toBeTruthy();
  });
});

describe('dupla aprovação de ações graves', () => {
  it('dar um cargo fica à espera e só vale com uma segunda pessoa da administração', async () => {
    const w = world();
    const wait = await w.as('ana', 'setRole', { who: 'gil', role: 'moderador' }) as { waiting?: true } | undefined;
    expect(wait?.waiting).toBe(true);
    expect(w.db.users.get('gil')?.role).toBe('pessoa');
    const open = await w.as('bea', 'getApprovals', nil); expect(open).toHaveLength(1);
    await expect(w.as('ana', 'decideApproval', { id: open[0]!.id, on: true }), 'quem propõe não confirma').rejects.toMatchObject({ code: 'proibido' });
    await w.as('bea', 'decideApproval', { id: open[0]!.id, on: true });
    expect(w.db.users.get('gil')?.role).toBe('moderador');
    expect(await w.as('bea', 'getApprovals', nil)).toHaveLength(0);
  });
});
