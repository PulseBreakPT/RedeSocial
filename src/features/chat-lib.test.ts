import { expect, it } from 'vitest';
import type { Chat } from '../../core/types';
import { byTime, stamp, whoIn } from './chat-lib';

const now = new Date(2026, 5, 17, 15, 30).getTime(), at = (days: number, hour = 9) => new Date(2026, 5, 17 - days, hour, 5).getTime();
const chat = (id: string, when?: number, x: object = {}) => ({ id, kind: 'conversa', isGroup: true, name: id, people: [], nicks: {}, members: 1, ...(when && { last: { at: when } }), ...x }) as unknown as Chat;
const who = (id: string, name: string) => ({ id, name });

it('a hora encurta conforme a distância: hoje a hora, ontem o nome, na semana o dia e depois a data', () => {
  expect(stamp(at(0), now)).toBe('09:05'); expect(stamp(at(1, 23), now)).toBe('Ontem'); expect(stamp(at(3), now)).toMatch(/^dom/i); expect(stamp(at(40), now)).toBe('08/05'); expect(stamp(at(400), now)).toBe('13/05/25');
});
it('arruma a lista por alturas sem lhe trocar a ordem', () => {
  const list = [chat('a', at(0)), chat('b', at(1)), chat('c', at(0, 8)), chat('d', at(4)), chat('e', at(20)), chat('f', at(90)), chat('g')];
  expect(byTime(list, now).map(([name, l]) => [name, l.map((k) => k.id).join('')])).toEqual([['Hoje', 'ac'], ['Ontem', 'b'], ['Esta semana', 'd'], ['Este mês', 'e'], ['Há mais tempo', 'fg']]);
  expect(byTime([chat('z', now + 5000)], now)[0]![0]).toBe('Hoje'); expect(byTime([], now)).toEqual([]);
});
it('num grupo diz quem lá está, pela alcunha, e quantos ficam por dizer', () => {
  const people = [who('1', 'Inês Valadares'), who('2', 'Rui Barroso'), who('3', 'Tomás Quintela'), who('4', 'Yara Monteiro')];
  expect(whoIn(chat('g', 0, { people: people.slice(0, 2), members: 3, nicks: { 2: 'Ruizinho' } }))).toBe('Inês, Ruizinho e tu'); expect(whoIn(chat('g', 0, { people, members: 12 }))).toBe('Inês, Rui, Tomás e mais 8');
});
