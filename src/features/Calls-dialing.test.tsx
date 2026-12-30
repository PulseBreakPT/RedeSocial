import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Chat } from '../../core/types';
import type { Session } from '../lib/rtc';

vi.mock('../ui/media-url', () => ({ useMediaUrl: (id?: string) => id }));
const { Dialing } = await import('./Calls');
const who = (name: string) => ({ id: name, name, tone: 1, online: true });
const chat = (x: object) => ({ id: 'c', kind: 'privada', name: 'Inês Valadares', isGroup: false, tone: 0, people: [who('Inês Valadares')], ...x }) as unknown as Chat;
const now = (video: boolean) => ({ room: 'r', peer: 'p', video, mic: true, remotes: {}, cam: { getVideoTracks: () => [{}] } }) as unknown as Session;
afterEach(cleanup);

it('mostra a quem se está a ligar enquanto ninguém atende', () => {
  const { container } = render(<Dialing chat={chat({})} now={now(false)} />);
  expect(screen.getByText('Inês Valadares')).toBeTruthy(); expect(screen.getByRole('status').textContent).toBe('A chamar…');
  expect(container.querySelectorAll('[data-cara]')).toHaveLength(1); expect(container.querySelector('video')).toBeNull();
});
it('num grupo mostra as caras de quem lá está', () => {
  const { container } = render(<Dialing chat={chat({ kind: 'conversa', isGroup: true, name: 'Jantar de quinta', people: [who('Inês Valadares'), who('Rui Barroso')] })} now={now(false)} />);
  expect(container.querySelectorAll('[data-cara]')).toHaveLength(2);
});
it('com a câmara ligada, a minha imagem fica por trás', () => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  expect(render(<Dialing chat={chat({})} now={now(true)} />).container.querySelector('video')).toBeTruthy();
});
