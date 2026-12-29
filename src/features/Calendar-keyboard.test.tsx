import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import type { EventView } from '../../core/types';
import { Calendar } from './Calendar';

const event = { id: 'sintetico', name: 'Encontro fictício de Ano Novo', at: +new Date(2028, 0, 1, 12), place: '' } as EventView;
const setup = (date: Date, events: EventView[] = []) => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(date);
  render(<MemoryRouter><Calendar events={events} /></MemoryRouter>);
};
afterEach(() => { cleanup(); vi.useRealTimers(); });
const day = (label: RegExp) => screen.getByRole<HTMLButtonElement>('button', { name: label });
const press = (key: string, shiftKey = false) => fireEvent.keyDown(document.activeElement!, { key, shiftKey });

it('só uma data entra na sequência Tab, com ano e indicação de hoje', () => {
  setup(new Date(2027, 11, 31, 12));
  const buttons = screen.getAllByRole<HTMLButtonElement>('button', { name: /nada marcado/ });
  expect(buttons.filter(b => b.tabIndex === 0)).toHaveLength(1);
  const selected = day(/31 de dezembro.*2027/);
  expect(selected.getAttribute('aria-current')).toBe('date');
  expect(selected.getAttribute('aria-pressed')).toBe('true');
  expect(within(screen.getByRole('grid')).getAllByRole('columnheader')).toHaveLength(7);
  selected.focus();
  expect(press('Tab')).toBe(true);
});

it('navega com seta para o dia seguinte atravessando mês e ano, mantendo foco e mostrando o encontro', () => {
  setup(new Date(2027, 11, 31, 12), [event]);
  day(/31 de dezembro/).focus();
  press('ArrowRight');
  const next = day(/, 1 de janeiro.*2028/);
  expect(document.activeElement).toBe(next);
  expect(next.getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByText(event.name)).toBeTruthy();
  press('ArrowLeft');
  expect(document.activeElement).toBe(day(/31 de dezembro.*2027/));
});

it('PageDown conserva o dia quando possível e limita o fim de mês e ano bissexto', () => {
  setup(new Date(2028, 0, 31, 12));
  day(/31 de janeiro/).focus();
  press('PageDown');
  expect(document.activeElement).toBe(day(/29 de fevereiro.*2028/));
  press('PageDown', true);
  expect(document.activeElement).toBe(day(/28 de fevereiro.*2029/));
  press('PageUp', true);
  expect(document.activeElement).toBe(day(/28 de fevereiro.*2028/));
});

it('na semana, Home/End e setas mantêm foco e deixam o controlo anterior/seguinte acessível', () => {
  setup(new Date(2028, 0, 5, 12));
  fireEvent.click(screen.getByRole('button', { name: 'Semana' }));
  day(/5 de janeiro/).focus();
  press('Home');
  expect(document.activeElement).toBe(day(/3 de janeiro.*2028/));
  press('End');
  expect(document.activeElement).toBe(day(/9 de janeiro.*2028/));
  press('ArrowDown');
  expect(document.activeElement).toBe(day(/16 de janeiro.*2028/));
  const previous = screen.getByRole('button', { name: 'Anterior' });
  previous.focus(); fireEvent.click(previous);
  expect(document.activeElement).toBe(previous);
  expect(day(/9 de janeiro.*2028/).getAttribute('aria-pressed')).toBe('true');
});
