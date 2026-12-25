import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Me } from '../../core/types';
import { Nook } from './Nook';

beforeEach(() => localStorage.clear()); afterEach(cleanup);
const me = (over: Partial<Me> = {}) => ({ name: 'Rita', ...over }) as Me;
it('mostra primeiro o que falta e conta o que já está feito', () => {
  const edit = vi.fn(); render(<Nook me={me({ bio: 'Olá', city: 'Leiria' })} posts={0} edit={edit} />);
  expect(screen.getByRole('img').getAttribute('aria-label')).toBe('2 de 5 já feitos');
  const cards = screen.getAllByRole('listitem').map((k) => k.querySelector('button')!); expect(cards.map((k) => k.disabled)).toEqual([false, false, false, true, true]);
  fireEvent.click(cards[0]!); expect(edit).toHaveBeenCalledTimes(1);
});
it('sai de cena quando está tudo feito, ou quando se deixa para depois', () => {
  const full = render(<Nook me={me({ photo: 'f', bio: 'Olá', city: 'Leiria', work: 'Padeira' })} posts={1} edit={() => {}} />); expect(full.container.innerHTML).toBe(''); full.unmount();
  const view = render(<Nook me={me()} posts={0} edit={() => {}} />); fireEvent.click(screen.getByRole('button', { name: 'Deixar para depois' })); expect(view.container.innerHTML).toBe('');
});
