// Álbuns por momentos, cápsulas que abrem de outra maneira, o ano em resumo e os capítulos de uma amizade.
import { describe, expect, it } from 'vitest';
import type { Ctx, Env } from './ctx';
import { call, type In, type OpName, type Out } from './index';
import { createUser, eraseUser } from './people';
import { createDb } from './store';
import { tick } from './tick';

const D = 864e5, T0 = Date.UTC(2027, 1, 2, 12);
async function world() {
  const db = createDb(), gone: string[] = []; let now = T0;
  const env: Env = { online: () => false, emit: () => {}, push: () => {}, dropMedia: (l) => { gone.push(...l); }, limits: false, after: () => {} };
  const ctx = (me = ''): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => { now += 1000; return call(ctx(me), name, input) as Promise<Out<K>>; };
  for (const h of ['ana', 'rui', 'eva', 'gil']) { createUser(ctx(), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth: '1990-05-05', id: h }); db.users.patch(h, { at: now - 900 * D }); }
  const pals = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  const pic = (id: string, owner: string) => { db.media.put({ id, owner, kind: 'foto', mime: 'image/png', name: 'f.png', size: 10, at: now }); return { id, kind: 'foto' as const }; };
  return { db, as, pals, pic, ctx, gone, pass: (ms: number) => { now += ms; }, tick: () => tick(ctx('')), now: () => now, told: (who: string, kind: string) => db.notices.by('user', who).filter((n) => n.kind === kind).length };
}
const event = async (w: Awaited<ReturnType<typeof world>>, at: number) => { await w.as('ana', 'saveEvent', { name: 'Jantar', about: '', at, place: 'Porto', audience: 'amigos', tone: 0 } as In<'saveEvent'>); return w.db.events.all().at(-1)!; };

describe('álbuns', () => {
  const start = async () => { const w = await world(); await w.pals('ana', 'rui'); await w.pals('ana', 'eva'); const { id } = await w.as('ana', 'saveAlbum', { name: 'Férias', with: ['rui', 'eva'] }); await w.as('ana', 'addToAlbum', { id, media: [w.pic('f1', 'ana')] }); await w.as('rui', 'addToAlbum', { id, media: [w.pic('f2', 'rui')] }); return { w, id }; };
  it('os momentos juntam fotografias, e só quem os fez ou trata do álbum os muda', async () => {
    const { w, id } = await start(), { id: mo } = await w.as('rui', 'saveMoment', { album: id, name: 'Praia', day: '2026-08-03', place: 'Tavira', spot: { lat: 37.123456, lng: -7.654321 }, photos: ['f1', 'f2'] });
    const a = await w.as('ana', 'getAlbum', { id }); expect(a.moments).toMatchObject([{ id: mo, name: 'Praia', place: 'Tavira', canEdit: true, lat: 37.124, lng: -7.654 }]); expect(a.photos.map((p) => p.moment)).toEqual([mo, mo]);
    await expect(w.as('eva', 'saveMoment', { album: id, id: mo, name: 'Outro' })).rejects.toThrow('Só quem fez'); await expect(w.as('gil', 'saveMoment', { album: id, name: 'Meu' })).rejects.toThrow('não é para ti'); await expect(w.as('ana', 'saveMoment', { album: id, name: 'x', day: '2026-13-40' })).rejects.toThrow('dia que exista');
    await w.as('ana', 'dropMoment', { album: id, id: mo }); const b = await w.as('ana', 'getAlbum', { id }); expect(b.moments).toEqual([]); expect(b.photos).toHaveLength(2); expect(b.photos.every((p) => !p.moment)).toBe(true);
  });
  it('um menor não marca nem vê sítios', async () => {
    const { w, id } = await start(); await w.as('ana', 'saveMoment', { album: id, name: 'Praia', place: 'Tavira', spot: { lat: 37, lng: -7 } }); w.db.users.patch('eva', { birth: '2010-03-01' }); w.db.guards.put({ id: 'eva:ana', child: 'eva', parent: 'ana', state: 'ativa', limit: 0, at: T0 });
    expect(JSON.stringify((await w.as('eva', 'getAlbum', { id })).moments)).not.toMatch(/Tavira|lat/); await expect(w.as('eva', 'saveMoment', { album: id, name: 'x', place: 'Casa' })).rejects.toThrow('18 anos');
  });
  it('as legendas são de todos, e as de quem sai saem com essa pessoa', async () => {
    const { w, id } = await start(); await w.as('rui', 'captionPhoto', { id, media: 'f1', text: 'A Ana na água' }); const f1 = async () => (await w.as('ana', 'getAlbum', { id })).photos.find((p) => p.media.id === 'f1')!; expect(await f1()).toMatchObject({ say: 'A Ana na água', sayBy: { id: 'rui' } });
    await w.as('eva', 'captionPhoto', { id, media: 'f1', text: 'Água gelada' }); expect((await f1()).sayBy!.id).toBe('eva'); await w.as('ana', 'captionPhoto', { id, media: 'f1', text: '' }); expect((await f1()).say).toBeUndefined();
    await w.as('rui', 'captionPhoto', { id, media: 'f1', text: 'Outra vez' }); eraseUser(w.ctx(), 'rui'); expect(JSON.stringify(w.db.albums.all())).not.toMatch(/rui|Outra vez/); expect(w.gone).toContain('f2'); await expect(w.as('gil', 'captionPhoto', { id, media: 'f1', text: 'x' })).rejects.toThrow();
  });
  it('mudar o nome do álbum não desfaz os momentos', async () => { const { w, id } = await start(); await w.as('ana', 'saveMoment', { album: id, name: 'Praia' }); await w.as('ana', 'saveAlbum', { id, name: 'Verão' }); expect((await w.as('rui', 'getAlbum', { id })).moments).toHaveLength(1); });
});

describe('cápsulas', () => {
  it('abre quando todos puserem a sua parte, e antes disso ninguém a lê', async () => {
    const w = await world(); await w.pals('ana', 'rui'); const { id } = await w.as('ana', 'saveCapsule', { title: 'Nós', open: w.now() + 300 * D, with: ['rui'], how: 'todos', text: 'segredo', media: [] });
    w.tick(); expect((await w.as('rui', 'getCapsules', undefined))[0]).toMatchObject({ opened: false, parts: [], how: 'todos' }); await w.as('ana', 'addToCapsule', { id, text: 'mais', media: [] }); expect((await w.as('rui', 'getCapsules', undefined))[0]!.opened).toBe(false);
    await w.as('rui', 'addToCapsule', { id, text: 'o meu', media: [] }); const c = (await w.as('ana', 'getCapsules', undefined))[0]!; expect(c.opened).toBe(true); expect(c.parts).toHaveLength(3); expect([w.told('ana', 'capsula'), w.told('rui', 'capsula')]).toEqual([1, 1]);
    await expect(w.as('ana', 'saveCapsule', { title: 'Só eu', open: w.now() + 9 * D, with: [], how: 'todos', text: 'x', media: [] })).rejects.toThrow('com quem');
  });
  it('abre no encontro, vai atrás dele se mudar de dia e guarda o dia se for desmarcado', async () => {
    const w = await world(); await w.pals('ana', 'rui'); const e = await event(w, T0 + 10 * D); expect((await w.as('ana', 'getCapsuleEvents', undefined)).map((k) => k.id)).toEqual([e.id]); await expect(w.as('rui', 'saveCapsule', { title: 'x', open: 0, with: [], how: 'encontro', event: e.id, text: 'x', media: [] })).rejects.toThrow('a que vais');
    await w.as('ana', 'saveCapsule', { title: 'Jantar', open: 0, with: ['rui'], how: 'encontro', event: e.id, text: 'olá', media: [] }); w.db.events.patch(e.id, { at: T0 + 20 * D }); w.tick(); const get = async () => (await w.as('ana', 'getCapsules', undefined))[0]!; expect(await get()).toMatchObject({ open: T0 + 20 * D, opened: false, event: { id: e.id } });
    w.db.events.patch(e.id, { cancelled: true }); w.tick(); expect((await get()).event).toBeUndefined(); w.pass(21 * D); w.tick(); expect((await get()).opened).toBe(true); expect(w.told('rui', 'capsula')).toBe(1);
  });
});

describe('memórias', () => {
  it('o ano em resumo é só meu, respeita o que escondi e não conta pessoas', async () => {
    const w = await world(); await w.pals('ana', 'rui'); const a = await w.as('ana', 'publish', { text: 'Com o Rui', audience: 'amigos', media: [], tagged: ['rui'] } as In<'publish'>); const y = await w.as('ana', 'getYear', { year: 2027 });
    expect(y).toMatchObject({ posts: 1, total: 2, people: [{ id: 'rui' }] }); expect(y.months.reduce((n, k) => n + k, 0)).toBe(2); expect((await w.as('ana', 'getYear', { year: 2020 })).total).toBe(0); expect((await w.as('eva', 'getYear', { year: 2027 })).total).toBe(0);
    await w.as('ana', 'hideMemory', { id: a.id, on: true }); expect((await w.as('ana', 'getYear', { year: 2027 })).posts).toBe(0);
  });
  it('cada ano de amizade é um capítulo, só com o que os dois podem ver', async () => {
    const w = await world(); await w.pals('ana', 'rui'); await w.pals('rui', 'eva'); const p = await w.as('ana', 'publish', { text: 'Praia', audience: 'amigos', media: [], tagged: ['rui'] } as In<'publish'>); await w.as('rui', 'comment', { post: p.id, text: 'que dia' } as In<'comment'>); w.pass(365 * D); await w.as('rui', 'comment', { post: p.id, text: 'saudades' } as In<'comment'>);
    const { chapters } = await w.as('ana', 'getUs', { who: 'rui' }); expect(chapters.map((k) => [k.year, k.began, k.mark])).toEqual([[2027, true, 'conversas'], [2028, false, 'conversas']]); expect(chapters[1]!.moments.map((m) => m.text)).toEqual(['saudades']); await expect(w.as('ana', 'getUs', { who: 'eva' })).rejects.toThrow('entre amigos');
  });
});
