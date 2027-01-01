// Só para os testes: um Lusorae pequeno em memória, com quatro pessoas e um relógio que se adianta à mão.
import { call, type In, type OpName, type Out } from './index';
import type { Ctx, Env } from './ctx';
import { createUser } from './people';
import { createDb } from './store';
import { tick } from './tick';

export const T0 = new Date(2026, 11, 1, 12).getTime(), H = 36e5, D = 864e5;
export function world(people = ['ana', 'rui', 'eva', 'gil']) {
  const db = createDb(); let now = T0;
  const env: Env = { online: () => false, emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: (_, fn) => fn() };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => call(ctx(me), name, input) as Promise<Out<K>>;
  people.forEach((h) => createUser(ctx(''), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth: '1990-05-05', id: h }));
  const befriend = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  const told = (who: string) => db.notices.by('user', who).map((n) => n.kind), post = async (who: string, text: string, more: Partial<In<'publish'>> = {}) => { now += 1000; return (await as(who, 'publish', { text, audience: 'publico', media: [], ...more })).id; };
  return { db, as, ctx, befriend, told, post, pass: (ms: number) => { now += ms; tick(ctx('sistema')); }, now: () => now };
}
