import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Chat, Reel } from '../../core/types';

const reels = [{ author: { id: 'ines', name: 'Inês Valadares' }, seen: false, close: false, stories: [{ id: 's', seen: false, audience: 'amigos' }] }] as unknown as Reel[], openReels = vi.fn();
vi.mock('../ui/media-url', () => ({ useMediaUrl: (id?: string) => id }));
vi.mock('../api/queries', () => ({ useGet: () => ({ data: reels }) }));
vi.mock('./Stories', () => ({ openReels }));
const { StoryOpen, useChatReel } = await import('./StoryFace');
const chat = (x: object) => ({ id: 'c', isGroup: false, request: false, locked: false, people: [{ id: 'ines', name: 'Inês Valadares', tone: 1 }], ...x }) as unknown as Chat;
const Probe = ({ of }: { of: Chat }) => { const r = useChatReel(of); return r ? <StoryOpen reel={r} /> : null; };
afterEach(cleanup);

it('abre a história de quem fala comigo a partir da lista', () => {
  render(<Probe of={chat({})} />);
  fireEvent.click(screen.getByRole('button', { name: 'História de Inês Valadares, por ver' })); expect(openReels).toHaveBeenCalledWith([reels[0]]);
});
it('não mostra histórias em grupos, pedidos, conversas trancadas nem de quem não as tem', () => {
  for (const x of [{ isGroup: true }, { request: true }, { locked: true }, { people: [{ id: 'rui' }] }, { people: [] }]) { render(<Probe of={chat(x)} />); expect(screen.queryByRole('button')).toBeNull(); cleanup(); }
});
