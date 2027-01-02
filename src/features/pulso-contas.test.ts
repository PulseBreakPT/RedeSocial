import { expect, it } from 'vitest';
import type { Chat, EventView, Person } from '../../core/types';
import { startsIn, taste, waitingForMe, type PulsoData } from './pulso-contas';

const NOW = 1e12, MIN = 6e4, HOUR = 60 * MIN, DAY = 24 * HOUR;
const who = (id: string, k: Partial<Person> = {}) => ({ id, name: `${id} Apelido`, tone: 0, friendship: 'amigo', close: false, ...k }) as Person;
const event = (k: Partial<EventView>) => ({ id: 'e', name: 'Jantar', host: who('Eva'), mine: 'convidado', at: NOW + 9 * DAY, cancelled: false, ...k }) as EventView;
const chat = (k: Partial<Chat>) => ({ id: 'c', isGroup: false, people: [who('Ana')], ...k }) as Chat;
const kinds = (d: PulsoData, like?: Parameters<typeof waitingForMe>[2]) => waitingForMe(d, NOW, like).map((k) => k.kind);

it('o que tem hora passa à frente, e quanto mais perto mais acima', () => {
  const plans = [{ id: 'm', chat: { id: 'c', name: 'Ana' }, plan: { at: NOW + 40 * MIN, title: 'Pôr a conversa em dia' } }] as unknown as PulsoData['plans'], voice = { n: 1, who: [who('Rui')], room: 'r', name: 'À mesa' } as PulsoData['voice'];
  expect(kinds({ voice, plans, events: [event({}), event({ id: 'v', mine: 'vou', at: NOW + 2 * HOUR })] })).toEqual(['chamada', 'encontro', 'sala', 'convite']);
  expect(waitingForMe({ plans }, NOW)[0]!.say).toBe('Começa daqui a 40 min');
  expect(kinds({ plans: plans!.map((p) => ({ ...p, plan: { ...p.plan, at: NOW + 5 * HOUR } })) as unknown as PulsoData['plans'] })).toEqual([]);
  expect(kinds({ events: [event({ mine: 'vou', at: NOW + HOUR, cancelled: true })] })).toEqual([]);
});
it('uma pergunta pesa mais a cada dia, e uma conversa trancada nunca aparece', () => {
  const [k] = waitingForMe({ chats: [chat({ id: 'a', owed: NOW - 2 * DAY }), chat({ id: 'b', owed: NOW - 2 * DAY, people: [who('Rui', { close: true })] })] }, NOW); expect(k).toMatchObject({ to: '/mensagens/b', say: 'À tua espera há 2 dias' });
  for (const hide of [{ locked: true }, { secret: true }, { muted: true }, { archived: true }, { request: true }] as unknown as Partial<Chat>[]) expect(kinds({ chats: [chat({ owed: NOW - 2 * DAY, ...hide })] })).toEqual([]);
});
it('um convite para amanhã sobe, e o gosto muda a ordem mas não esconde', () => {
  const pulse = { replied: { n: 1, who: [who('Rui')], href: '/p/1' } } as unknown as PulsoData['pulse'];
  expect(kinds({ pulse, events: [event({})] })).toEqual(['resposta', 'convite']); expect(kinds({ pulse, events: [event({ at: NOW + DAY })] })).toEqual(['convite', 'resposta']);
  expect(kinds({ pulse, events: [event({})] }, (k) => (k === 'resposta' ? taste(0, 9) : 1))).toEqual(['convite', 'resposta']); expect(taste(0, 99)).toBe(.6);
});
it('diz quanto falta como se diz em voz alta', () => { expect([-5, 0, 12, 60, 130].map((m) => startsIn(NOW + m * MIN, NOW))).toEqual(['Já começou', 'Está a começar', 'Começa daqui a 12 min', 'Começa daqui a 1 hora', 'Começa daqui a 2 horas']); });
