import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { dayKey, Fortnight, howLong, Until } from './social';

afterEach(() => { cleanup(); vi.useRealTimers(); });
it('conta o tempo de amizade em anos e meses, sem adiantar o mês', () => {
  const now = +new Date(2026, 5, 15, 12);
  expect(howLong(+new Date(2023, 3, 10, 12), now)).toMatchObject({ text: '3 anos e 2 meses', turn: 4 });
  expect(howLong(+new Date(2026, 4, 20, 12), now).text).toBe('26 dias'); expect(howLong(now, now).text).toBe('Desde hoje');
  expect(howLong(+new Date(2025, 5, 16, 12), now)).toMatchObject({ text: '11 meses', left: 1, turn: 1 });
});
it('diz quanto falta e desaparece à hora certa', () => {
  vi.useFakeTimers({ now: new Date(2026, 0, 1, 10) }); const { container } = render(<Until at={+new Date(2026, 0, 2, 11, 5)} />);
  expect(screen.getByRole('timer').textContent).toBe('01dia01hora05minutos');
  cleanup(); render(<Until at={Date.now() - 1000} />); expect(container.querySelector('[role=timer]')).toBeNull();
});
it('marca os dias com encontros e volta a mostrar tudo ao tocar outra vez', () => {
  vi.useFakeTimers({ now: new Date(2026, 11, 30, 9) }); const pick = vi.fn(), day = +new Date(2027, 0, 2, 21), { rerender } = render(<Fortnight days={[day]} value="" onChange={pick} />);
  expect(screen.getAllByRole('button')).toHaveLength(14); const b = screen.getByRole('button', { name: /há encontros/ }); expect(b.textContent).toContain('2');
  fireEvent.click(b); expect(pick).toHaveBeenLastCalledWith(dayKey(day));
  rerender(<Fortnight days={[day]} value={dayKey(day)} onChange={pick} />); fireEvent.click(screen.getByRole('button', { name: /há encontros/ })); expect(pick).toHaveBeenLastCalledWith('');
});
