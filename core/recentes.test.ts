import { describe, expect, it } from 'vitest';
import { age, has, link, unlink, type Ctx, type Env } from './ctx';
import { call, type In, type OpName, type Out } from './index';
import { createUser } from './people';
import { candidatas, daPraca, nomesDeTodos, POUCAS } from './recentes';
import { createDb } from './store';
import { DAY, MIN } from './text';
import type { PostRow } from './types';

const T0 = new Date(2026, 11, 1, 12).getTime();
/** Uma rede com tantas publicações que já não se lê tudo. */
function grande(n = POUCAS + 2000) {
  const db = createDb(), env: Env = { online: () => true, emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: (_, fn) => fn() }; let now = T0;
  const x = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => call(x(me), name, input) as Promise<Out<K>>;
  for (const id of ['ana', 'rui', 'eva', 'gil']) createUser(x(''), { name: id, handle: id, id, birth: '1990-05-05' });
  for (let k = 0; k < 40; k++) createUser(x(''), { name: `Vizinho ${k}`, handle: `vizinho${k}`, id: `v${k}`, birth: '1985-01-01' });
  const row = (id: string, o: Partial<PostRow> = {}): PostRow => ({ id, author: 'v0', at: now, created: now, text: `Texto número ${id}`, audience: 'publico', status: 'publicado', media: [], tagged: [], co: [], coAsked: [], edits: [], comments: 'todos', views: 0, ...o });
  for (let k = 0; k < n; k++) db.posts.load(row(`p${String(k).padStart(6, '0')}`, { author: `v${k % 40}`, at: now - (n - k) * MIN, created: now - (n - k) * MIN }));
  for (const [a, b] of [['ana', 'rui'], ['rui', 'ana']] as const) link(x(''), 'amigo', a, b);
  return { db, x, as, row, pass: (ms: number) => { now += ms; }, now: () => now };
}
const ids = (l: { id: string }[]) => l.map((p) => p.id);

describe('chegar às publicações sem ler a rede toda', () => {
  it('a ordem fica certa com publicações novas, antigas, mudadas e apagadas', () => {
    const w = grande(50), all = () => ids(daPraca(w.x('ana'), Infinity)), certo = () => ids(w.db.posts.all().filter((p) => p.status === 'publicado' && (p.audience === 'publico' || p.group) && p.at <= w.now()).sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1)));
    expect(all()).toEqual(certo()); let semente = 7; const r = (n: number) => { semente = (semente * 48271) % 2147483647; return semente % n; };
    for (let k = 0; k < 600; k++) {
      const some = w.db.posts.all()[r(w.db.posts.size)]!;
      if (k % 5 === 0) w.db.posts.del(some.id); else if (k % 5 === 1) w.db.posts.patch(some.id, { audience: r(2) ? 'amigos' : 'publico' }); else if (k % 5 === 2) w.db.posts.patch(some.id, { at: w.now() - r(90) * MIN, status: r(3) ? 'publicado' : 'arquivado' }); else w.db.posts.put(w.row(`n${k}`, { at: w.now() - r(40) * MIN }));
    }
    expect(all()).toEqual(certo());
  });
  it('lê tudo numa rede pequena, e poucas numa grande', () => {
    expect(candidatas(grande(300).x('ana'))).toHaveLength(300);
    const w = grande(9000), l = candidatas(w.x('ana')); expect(l.length).toBeLessThan(2600); expect(ids(l)).toContain('p008999');
  });
  it('o que um amigo publicou há muito continua a chegar, e o que é só para amigos não sai deles', async () => {
    const w = grande(); w.db.posts.put(w.row('velha', { author: 'rui', audience: 'amigos', text: 'Segredo entre amigos', at: w.now() - 200 * DAY })); w.db.posts.put(w.row('nova', { author: 'rui', audience: 'amigos', text: 'Segredo entre amigos' }));
    expect(ids((await w.as('ana', 'getFeed', { scope: 'amigos' })).items)).toEqual(['nova', 'velha']); expect(ids((await w.as('ana', 'getFeed', { scope: 'paraTi' })).items)).toContain('nova');
    for (const [op, i] of [['getFeed', { scope: 'paraTi' }], ['getFeed', { scope: 'amigos' }], ['getOutside', {}], ['search', { q: 'segredo' }], ['getFound', { q: 'segredo entre' }], ['getExplore', undefined], ['getShots', undefined]] as const) expect(JSON.stringify(await w.as('eva', op, i as never)), op).not.toContain('Segredo entre');
    expect((await w.as('ana', 'search', { q: 'segredo' })).total).toBe(2);
  });
  it('bloquear, silenciar, apagar, arquivar e fechar têm efeito logo, no feed, no Explorar e na pesquisa', async () => {
    const w = grande(), sees = async (who = 'eva') => JSON.stringify([await w.as(who, 'getFeed', { scope: 'paraTi' }), await w.as(who, 'getOutside', { order: 'recentes' }), await w.as(who, 'getFound', { q: 'marmelada' })]).includes('marmelada');
    const post = (id: string) => w.db.posts.put(w.row(id, { author: 'gil', text: 'Fiz marmelada' })); post('m1'); expect(await sees()).toBe(true);
    await w.as('eva', 'block', { who: 'gil', on: true }); expect(await sees()).toBe(false); await w.as('eva', 'block', { who: 'gil', on: false }); expect(await sees()).toBe(true);
    await w.as('gil', 'block', { who: 'eva', on: true }); expect(await sees()).toBe(false); await w.as('gil', 'block', { who: 'eva', on: false });
    await w.as('eva', 'setLink', { who: 'gil', kind: 'silencia', on: true }); expect(await sees()).toBe(false); await w.as('eva', 'setLink', { who: 'gil', kind: 'silencia', on: false }); expect(await sees()).toBe(true);
    await w.as('gil', 'editPost', { id: 'm1', audience: 'eu' }); expect(await sees()).toBe(false); post('m2'); expect(await sees()).toBe(true);
    w.db.posts.patch('m2', { status: 'arquivado' }); expect(await sees()).toBe(false); post('m3'); await w.as('gil', 'deletePost', { id: 'm3' }); expect(await sees()).toBe(false);
  });
  it('o que está marcado para mais tarde só aparece à sua hora', () => { const w = grande(); w.db.posts.put(w.row('logo', { at: w.now() + 5 * MIN })); expect(ids(daPraca(w.x('eva')))).not.toContain('logo'); w.pass(6 * MIN); expect(ids(daPraca(w.x('eva')))[0]).toBe('logo'); });
  it('o feed passa de página sem repetir nem parar antes do fim', async () => {
    const w = grande(), seen = new Set<string>(); let after: string | undefined, n = 0;
    for (let k = 0; k < 12; k++) { const f = await w.as('ana', 'getFeed', { scope: 'paraTi', ...(after && { after }) }); for (const p of f.items) { expect(seen.has(p.id)).toBe(false); seen.add(p.id); n++; } after = f.next; if (!after) break; w.pass(20_000); }
    expect(n).toBeGreaterThan(100);
  });
  it('a pesquisa encontra o que é antigo, por palavra, por frase e por etiqueta', async () => {
    const w = grande(); w.db.posts.put(w.row('antiga', { author: 'gil', text: 'O melhor medronho da serra #Aguardente', at: w.now() - 300 * DAY }));
    for (const q of ['medronho', 'MEDRÔNHO', 'melhor medronho serra', '#aguardente']) expect(ids((await w.as('eva', 'getFound', { q })).items), q).toEqual(['antiga']);
    const s = await w.as('eva', 'search', { q: 'aguarden' }); expect(s.tags).toEqual(['aguardente']); expect((await w.as('eva', 'search', { q: 'vizinho 7' })).people.map((p) => p.name)).toContain('Vizinho 7');
  });
  it('quem chega por último também é sugerido', async () => { const w = grande(), x = w.x(''); for (let k = 0; k < 3500; k++) createUser({ ...x, now: T0 - 90 * DAY + k }, { name: `Gente ${k}`, handle: `gente${k}`, id: `g${k}`, birth: '1985-01-01' }); createUser({ ...x, now: T0 + 1 }, { name: 'Acabada de Chegar', handle: 'chegou', id: 'chegou', birth: '1985-01-01', }); w.db.users.patch('chegou', { city: 'Braga' }); w.db.users.patch('eva', { city: 'braga' }); expect((await w.as('eva', 'suggestPeople', undefined)).map((p) => p.id)).toContain('chegou'); });
});
describe('respostas guardadas à parte', () => {
  it('as ligações acompanham cada mudança, venha de uma operação ou do arranque', () => {
    const { x, db } = grande(5), c = x('ana'); expect(has(c, 'segue', 'ana', 'eva')).toBe(false); link(c, 'segue', 'ana', 'eva'); expect(has(c, 'segue', 'ana', 'eva')).toBe(true); expect(has(c, 'segue', 'eva', 'ana')).toBe(false); unlink(c, 'segue', 'ana', 'eva'); expect(has(c, 'segue', 'ana', 'eva')).toBe(false);
    db.edges.load({ id: 'bloqueia:ana>gil', kind: 'bloqueia', from: 'ana', to: 'gil', at: T0 }); expect(has(c, 'bloqueia', 'ana', 'gil')).toBe(true); db.edges.forget('bloqueia:ana>gil'); expect(has(c, 'bloqueia', 'ana', 'gil')).toBe(false);
    link(c, 'proximo', 'ana', 'rui'); link({ ...c, now: T0 + 5 }, 'proximo', 'ana', 'rui'); expect(has(c, 'proximo', 'ana', 'rui')).toBe(true);
  });
  it('a idade muda no dia dos anos, e uma data impossível nunca prova a maioridade', () => {
    const d = (s: string) => Date.parse(s); expect(age('2008-12-26', d('2026-12-25T23:59:59Z'))).toBe(17); expect(age('2008-12-26', d('2026-12-26T00:00:00Z'))).toBe(18); expect(age('2008-12-26', d('2026-12-25T10:00:00Z'))).toBe(17);
    for (const b of ['2008-02-30', 'ontem', '', '2030-01-01', '1800-01-01']) expect(age(b, d('2026-12-26T00:00:00Z'))).toBeNaN(); expect(age('1990-01-01', NaN)).toBeNaN();
  });
  it('um nome novo passa logo a estar protegido nas tendências', () => { const { db } = grande(5); expect(nomesDeTodos(db).has('zulmira')).toBe(false); db.users.patch('gil', { name: 'Zulmira Gil' }); expect(nomesDeTodos(db).has('zulmira')).toBe(true); });
});
