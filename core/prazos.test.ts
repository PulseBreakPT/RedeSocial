import { expect, it } from 'vitest';
import { privacyRetention } from './tick';
import { siteStrips } from './site';
import { createDb } from './store';
import type { Ctx } from './ctx';
import { DAY, day } from './text';

const now = Date.UTC(2027, 5, 1);
const user = (id: string, role = 'pessoa') => ({ id, role, status: 'ativa', settings: {}, birth: '1990-01-01' }) as never;
const world = () => { const db = createDb(); return { db, x: { db, now, me: 'a', env: { requireTermsForUgc: true } } as unknown as Ctx }; };

it('os prazos da política saem mesmo: minutos, histórias vistas, registo da equipa e prova dos pedidos', () => {
  const { db, x } = world(); db.users.put(user('a')); db.stories.put({ id: 's', author: 'a', layers: [], stickers: [], until: 0 } as never);
  for (const [id, days] of [['velho', 191], ['novo', 189]] as const) db.usage.put({ id, user: 'a', day: day(now - days * DAY), secs: 60 });
  for (const [id, days] of [['velha', 61], ['nova', 59]] as const) db.storyViews.put({ id, story: 's', user: 'a', at: now - days * DAY, answers: {} });
  for (const [id, days] of [['velho', 731], ['novo', 729]] as const) db.audit.put({ id, at: now - days * DAY, who: 'a', what: 'x', target: 'a' });
  const ask = { kind: 'memoria', who: 'a', by: 'a', note: 'prova', at: 0, answer: 'sim' } as const;
  db.memorials.put({ ...ask, id: 'velha', state: 'aceite', closed: now - 91 * DAY }); db.memorials.put({ ...ask, id: 'nova', state: 'aceite', closed: now - 89 * DAY }); db.memorials.put({ ...ask, id: 'aberta', state: 'aberto' });
  privacyRetention(x);
  expect(db.usage.all().map((k) => k.id)).toEqual(['novo']); expect(db.storyViews.all().map((k) => k.id)).toEqual(['nova']); expect(db.audit.all().map((k) => k.id)).toEqual(['novo']);
  expect(['velha', 'nova', 'aberta'].map((k) => db.memorials.get(k)!.note)).toEqual(['', 'prova', 'prova']); expect(db.memorials.get('velha')!.answer).toBe('sim');
});

it('só a equipa vê que falta uma segunda pessoa para rever recursos', () => {
  const { db, x } = world(); db.users.put(user('a', 'admin')); db.users.put(user('b'));
  expect(siteStrips(x).map((k) => k.id)).toEqual(['revisor']); expect(siteStrips({ ...x, me: 'b' })).toEqual([]);
  db.users.put(user('c', 'moderador')); expect(siteStrips(x)).toEqual([]);
});
