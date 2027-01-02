// O que fazia quem chega desistir: cada caso é um dos que as personagens encontraram.
import { expect, it } from 'vitest';
import { TOPICS } from '../src/features/topic';
import { INTERESTS } from './ligar';
import { createUser } from './people';
import { obj, text } from './schema';
import { createDb } from './store';
import type { Ctx } from './ctx';

it('tudo o que se pode escolher nos gostos é aceite pelo motor', () => { expect(Object.keys(TOPICS).filter((k) => !(INTERESTS as readonly string[]).includes(k))).toEqual([]); });
it('o erro de um campo diz o nome que a pessoa vê, e não o de dentro', () => { expect(() => obj({ handle: text(20, 3) })({ handle: 'ze' }, 'pedido')).toThrow('Campo «nome de utilizador» precisa de pelo menos 3 caracteres.'); });
it('a terra fica só para quem a escreve, tenha-a posto no registo ou mais tarde', () => {
  const x = { db: createDb(), me: '', now: Date.now(), env: { online: () => false, emit() {}, push() {}, dropMedia() {}, limits: false, after() {} } } as unknown as Ctx;
  for (const [id, more] of [['ana', { city: 'Toronto' }], ['rui', {}]] as const) expect(createUser(x, { name: id, handle: id, birth: '1990-01-01', id, quietCity: true, ...more }).settings.campos).toMatchObject({ cidade: 'ninguem' });
});
