// Ver sem conta: só o que o autor abriu, enquanto o quiser aberto e enquanto continuar a poder ser visto.
import { describe, expect, it } from 'vitest';
import { authCall, createVault, purge, sessionOf, sweepVault, type AuthEnv, type AuthIn, type AuthName, type AuthOut } from './auth';
import type { Ctx, Env } from './ctx';
import { call, type In, type OpName, type Out } from './index';
import { OPEN_FOR, peekMedia } from './porta';
import { createDb } from './store';
import { TERMS } from './terms';

async function world() {
  const db = createDb(), vault = createVault(); let now = Date.UTC(2026, 5, 10, 12); const jars = new Map<string, string[]>();
  const env: Env = { online: () => false, emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: () => {} };
  const ctx = (me = ''): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => call(ctx(me), name, input) as Promise<Out<K>>;
  const a = (who: string): AuthEnv => ({ x: ctx(), vault, methods: { email: false } as never, tokens: jars.get(who) ?? [], set: (l) => { jars.set(who, l); }, ua: '', ip: '1', origin: 'https://largo.test', site: 'Largo', hash: async (p) => p, verify: async (p, h) => p === h, deliver: async () => {}, hit: () => {}, closed: () => {}, passkeys: () => { throw new Error('não'); } });
  const by = <K extends AuthName>(who: string, name: K, input: AuthIn<K>) => authCall(a(who), name, input) as Promise<AuthOut<K>>;
  const ids: Record<string, string> = {};
  for (const h of ['ana', 'rui', 'eva']) { await by(h, 'register', { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth: '1990-05-05', password: 'uma frase bem comprida 7', terms: TERMS, adult: true } as never); ids[h] = (await sessionOf(vault, jars.get(h)![0], now))!.user; db.users.patch(ids[h]!, { settings: { ...db.users.get(ids[h]!)!.settings, privado: false } }); }
  const post = async (who: string, text: string, more: Partial<In<'publish'>> = {}) => { now += 1000; return (await as(ids[who]!, 'publish', { text, audience: 'publico', media: [], ...more })).id; };
  return { db, vault, ids, as, by, post, ctx, pass: (ms: number) => { now += ms; } };
}
const GONE = /já não está aberta/;

describe('ver sem conta', () => {
  it('nada se abre sozinho: só o autor abre, e quem chega vê sem conta', async () => {
    const w = await world(), p = await w.post('ana', 'Olá a todos, @rui incluído');
    await expect(w.by('ninguem', 'peek', { token: 'x'.repeat(32) })).rejects.toThrow(GONE); await expect(w.by('ninguem', 'peek', { token: p })).rejects.toThrow();
    await expect(w.by('ninguem', 'openDoor', { post: p })).rejects.toThrow(/Entra na tua conta/); await expect(w.by('rui', 'openDoor', { post: p })).rejects.toThrow(/Só dá para abrir/);
    const d = await w.by('ana', 'openDoor', { post: p }), seen = await w.by('ninguem', 'peek', { token: d.token });
    expect(seen).toMatchObject({ who: { handle: 'ana' }, post: { id: p, text: 'Olá a todos, @… incluído' } }); expect(seen).not.toHaveProperty('posts'); expect(JSON.stringify(seen)).not.toMatch(/1990|birth|settings|rui/);
    expect((await w.by('ana', 'openDoor', { post: p })).token).toBe(d.token); expect(await w.by('ana', 'doors', undefined as never)).toHaveLength(1); expect(await w.by('rui', 'doors', undefined as never)).toEqual([]);
  });
  it('fechar tem efeito imediato, e uma pessoa não fecha o que é de outra', async () => {
    const w = await world(), p = await w.post('ana', 'olá'), { token } = await w.by('ana', 'openDoor', { post: p });
    expect(await w.by('rui', 'closeDoor', { post: p })).toEqual({ n: 0 }); expect(await w.by('rui', 'closeDoor', { all: true })).toEqual({ n: 0 }); expect((await w.by('x', 'peek', { token })).post!.id).toBe(p);
    expect(await w.by('ana', 'closeDoor', { post: p })).toEqual({ n: 1 }); await expect(w.by('x', 'peek', { token })).rejects.toThrow(GONE);
  });
  it('caduca ao fim do prazo e a limpeza apaga o registo', async () => {
    const w = await world(), p = await w.post('ana', 'olá'), { token } = await w.by('ana', 'openDoor', { post: p }); w.pass(OPEN_FOR + 1);
    await expect(w.by('x', 'peek', { token })).rejects.toThrow(GONE); sweepVault(w.vault, w.ctx().now); expect(w.vault.codes.all().some((r) => r.id.startsWith('ver:'))).toBe(false);
  });
  it('volta a perguntar a cada pedido se um desconhecido ainda podia ver', async () => {
    const w = await world(), { ana } = w.ids as { ana: string }, change: [string, (p: string) => void, (p: string) => void][] = [
      ['amigos', (p) => w.db.posts.patch(p, { audience: 'amigos' }), (p) => w.db.posts.patch(p, { audience: 'publico' })], ['removida', (p) => w.db.posts.patch(p, { status: 'removido' }), (p) => w.db.posts.patch(p, { status: 'publicado' })], ['sensível', (p) => w.db.posts.patch(p, { sensitive: true }), (p) => w.db.posts.patch(p, { sensitive: false })], ['marcada', (p) => w.db.posts.patch(p, { tagged: [w.ids.rui!] }), (p) => w.db.posts.patch(p, { tagged: [] })],
      ['privada', () => w.db.users.patch(ana, { settings: { ...w.db.users.get(ana)!.settings, privado: true } }), () => w.db.users.patch(ana, { settings: { ...w.db.users.get(ana)!.settings, privado: false } })], ['suspensa', () => w.db.users.patch(ana, { status: 'suspensa' }), () => w.db.users.patch(ana, { status: 'ativa' })], ['menor', () => w.db.users.patch(ana, { birth: '2012-01-01' }), () => w.db.users.patch(ana, { birth: '1990-05-05' })],
    ];
    const p = await w.post('ana', 'olá'), { token } = await w.by('ana', 'openDoor', { post: p });
    for (const [name, off, on] of change) { off(p); await expect(w.by('x', 'peek', { token }), name).rejects.toThrow(GONE); on(p); expect((await w.by('x', 'peek', { token })).post, name).toBeTruthy(); }
  });
  it('não abre o que é de outros, de comunidades ou que mostra mais gente, nem contas de menores ou privadas', async () => {
    const w = await world(), { ana, rui } = w.ids as Record<string, string>, g = await w.as(ana!, 'createGroup', { name: 'Caminhadas', about: '', topic: '', privacy: 'publico', rules: [], askJoin: false, askPost: false, tone: 0 }), own = await w.post('ana', 'olá');
    const no = [await w.post('ana', 'na comunidade', { group: g.id }), await w.post('ana', 'só amigos', { audience: 'amigos' }), await w.post('ana', 'a ver isto', { quote: await w.post('rui', 'dele') })];
    for (const p of no) await expect(w.by('ana', 'openDoor', { post: p })).rejects.toThrow(/Só dá para abrir/);
    w.db.users.patch(ana!, { settings: { ...w.db.users.get(ana!)!.settings, privado: true } }); await expect(w.by('ana', 'openDoor', {})).rejects.toThrow(/Só contas de adultos/); w.db.users.patch(ana!, { settings: { ...w.db.users.get(ana!)!.settings, privado: false } });
    const { token } = await w.by('ana', 'openDoor', {}); expect((await w.by('x', 'peek', { token })).posts!.map((k) => k.id)).toEqual([own]);
    w.db.users.patch(rui!, { birth: '2012-01-01' }); await expect(w.by('rui', 'openDoor', {})).rejects.toThrow();
  });
  it('quem foi bloqueado não vê com a sua conta, e apagar a conta fecha tudo', async () => {
    const w = await world(), p = await w.post('ana', 'olá'), { token } = await w.by('ana', 'openDoor', { post: p }); await w.as(w.ids.ana!, 'block', { who: w.ids.rui!, on: true });
    await expect(w.by('rui', 'peek', { token })).rejects.toThrow(GONE); expect((await w.by('eva', 'peek', { token })).post!.id).toBe(p);
    purge(w.vault, w.ids.ana!); await expect(w.by('x', 'peek', { token })).rejects.toThrow(GONE); expect(w.vault.codes.all().some((r) => r.id.startsWith('ver:'))).toBe(false);
  });
  it('só entrega os ficheiros que estão à vista nessa ligação', async () => {
    const w = await world(), { ana } = w.ids as { ana: string }; for (const id of ['mda', 'mdb']) w.db.media.put({ id, owner: ana, kind: 'foto', mime: 'image/png', name: 'f.png', size: 9, at: 0 });
    const p = await w.post('ana', 'uma', { media: [{ id: 'mda', kind: 'foto' }] }); await w.post('ana', 'outra', { media: [{ id: 'mdb', kind: 'foto' }] }); const { token } = await w.by('ana', 'openDoor', { post: p }), x = w.ctx();
    expect(peekMedia(x, w.vault, token, 'mda')).toBe(true); expect(peekMedia(x, w.vault, token, 'mdb')).toBe(false); expect(peekMedia(x, w.vault, 'y'.repeat(32), 'mda')).toBe(false); await w.by('ana', 'closeDoor', { post: p }); expect(peekMedia(x, w.vault, token, 'mda')).toBe(false);
  });
});
