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

const withPortrait = (s: Story): Reel => ({ ...make(s), author: { name: 'Rita Silva', photo: 'retrato-autora' } as Person });
it.each([
  { label: 'texto', value: { ...story, media: undefined, text: 'Um dia junto ao mar' }, detail: 'Um dia junto ao mar' },
  { label: 'vídeo', value: { ...story, media: { kind: 'video' as const, id: 'video-ficticio' }, text: 'Passeio pelo Algarve' }, detail: 'Vídeo · Passeio pelo Algarve' },
  { label: 'desenho', value: { ...story, media: undefined, ink: [{ pen: 'caneta' as const, color: '#123456', w: 1, p: [0,0,1,1] }], text: '' }, detail: 'Desenho' },
])('o postal de $label preserva conteúdo e tipo mesmo quando a pessoa tem retrato', ({value,detail}) => {
  const {container}=render(<StoryPreview reel={withPortrait(value as Story)} saveData={false}/>);
  expect(container.querySelector('img')?.dataset.foto).toBe('retrato-autora');
  expect(container.textContent).toBe(detail);
  expect(container.querySelector('video')).toBeNull();
});
it('o retrato não é pedido em histórias únicas nem com poupança de dados', () => {
  const single={...story,once:true};const plain={...story,media:undefined,text:'Texto fictício'};
  const {container,rerender}=render(<StoryPreview reel={withPortrait(single)} saveData={false}/>);
  expect(container.querySelector('img')).toBeNull();expect(container.textContent).toBe('Ver uma vez');
  rerender(<StoryPreview reel={withPortrait(plain)} saveData/>);
  expect(container.querySelector('img')).toBeNull();expect(container.textContent).toBe('Texto fictício');
  rerender(<StoryPreview reel={withPortrait(story)} saveData={false}/>);
  expect(container.querySelector('img')?.dataset.foto).toBe('uma-foto');
});
