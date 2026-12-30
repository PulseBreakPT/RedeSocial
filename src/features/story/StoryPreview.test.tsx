import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Person, Reel, Story } from '../../../core/types';
import { StoryPreview } from './StoryPreview';

vi.mock('../../ui/media', () => ({ Photo: ({ id }: { id: string }) => <img alt="" data-foto={id} /> }));
vi.mock('../../ui/controls', () => ({ Icon: () => null }));
vi.mock('../Stories', () => ({ headline: (story: Story) => story.text }));
afterEach(cleanup);

const story: Story = {
  id: 's1', at: 1, until: 2, text: 'Ria Formosa', tone: 1, seen: false, audience: 'amigos',
  stickers: [], ai: false, once: false, media: { kind: 'foto', id: 'uma-foto' },
};
const make = (...stories: Story[]): Reel => ({ author: { name: 'Rita Silva' } as Person, seen: false, close: false, stories });

it('uma história de visualização única não antecipa a imagem nem o texto', () => {
  const { container } = render(<StoryPreview reel={make({ ...story, once: true })} saveData={false} />);
  expect(container.textContent).toBe('Ver uma vez');
  expect(container.querySelector('img')).toBeNull();
});

it('mostra a primeira história por ver e omite a fotografia com poupança de dados ou recorte', () => {
  const reel = make({ ...story, seen: true, id: 's0', text: 'Anterior', once: true }, story);
  const { container, rerender } = render(<StoryPreview reel={reel} saveData={false} />);
  expect(container.querySelector('img')?.dataset.foto).toBe('uma-foto');
  rerender(<StoryPreview reel={reel} saveData />);
  expect(container.querySelector('img')).toBeNull();
  expect(container.textContent).toBe('Ria Formosa');
  rerender(<StoryPreview reel={make({ ...story, frame: { x: 0, y: 0, size: 2, turn: 0 } })} saveData={false} />);
  expect(container.querySelector('img')).toBeNull();
});
