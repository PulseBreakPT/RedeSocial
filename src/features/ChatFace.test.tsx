import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Chat, Message } from '../../core/types';

vi.mock('../ui/media-url', () => ({ useMediaUrl: (id?: string) => id }));
const { ChatFace, LastState } = await import('./ChatFace');

const who = (name: string) => ({ id: name, name, tone: 1, online: true });
const chat = (x: object) => ({ id: 'c', kind: 'conversa', name: 'Jantar de quinta', isGroup: true, tone: 0, unread: 0, people: [who('Inês Valadares'), who('Rui Barroso'), who('Tomás Quintela')], ...x }) as unknown as Chat;
const last = (x: Partial<Message>) => chat({ last: { id: 'm', mine: true, kind: 'texto', text: 'Olá', status: 'entregue', ...x } });
const faces = (x: Chat) => render(<ChatFace chat={x} size={48} presence />).container.querySelectorAll('[data-cara]').length;
afterEach(cleanup);

it('mostra duas pessoas num grupo de amigos sem fotografia', () => {
  expect(faces(chat({}))).toBe(2);
});
it('respeita a fotografia do grupo, os canais, as difusões e as conversas a dois', () => {
  for (const x of [{ photo: 'f' }, { kind: 'canal', group: 'g' }, { kind: 'difusao' }, { people: [who('Rui Barroso')] }, { kind: 'privada', isGroup: false, people: [who('Rui Barroso')] }]) { expect(faces(chat(x))).toBe(1); cleanup(); }
});
it('diz em que ponto vai a minha última mensagem', () => {
  for (const [status, says] of [['enviada', 'Enviada'], ['entregue', 'Entregue'], ['lida', 'Lida']] as const) { render(<LastState chat={last({ status })} />); expect(screen.getByRole('img', { name: says })).toBeTruthy(); cleanup(); }
});
it('não diz nada sobre mensagens dos outros, apagadas, agendadas ou chamadas, nem com mensagens por ler', () => {
  for (const x of [last({ mine: false }), last({ deleted: true }), last({ status: 'agendada' }), last({ call: {} as never }), last({ kind: 'sistema' }), { ...last({}), unread: 1 }, chat({})]) { expect(render(<LastState chat={x} />).container.innerHTML).toBe(''); cleanup(); }
});
