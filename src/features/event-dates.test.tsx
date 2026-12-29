// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EventView } from '../../core/types';
import { openEventForm } from './event-form';

const spies = vi.hoisted(() => ({ show: vi.fn(), mutate: vi.fn() }));
vi.mock('../ui/modal', async original => ({ ...await original<typeof import('../ui/modal')>(), show: spies.show }));
vi.mock('../api/queries', async original => ({ ...await original<typeof import('../api/queries')>(), useDo: () => ({ mutate: spies.mutate, isPending: false }) }));
vi.mock('../ui/Dialog', () => ({ Dialog: ({ children, foot }: { children: ReactNode; foot: ReactNode }) => <>{children}{foot}</> }));
const originalZone = process.env.TZ;
afterEach(() => {
  cleanup(); vi.clearAllMocks(); vi.useRealTimers(); vi.unstubAllGlobals();
  if (originalZone === undefined) delete process.env.TZ; else process.env.TZ = originalZone;
});
const start = (tz: string, now: string) => {
  process.env.TZ = tz;
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(now));
};
const open = (props: Parameters<typeof openEventForm>[0]) => {
  openEventForm(props);
  return render(spies.show.mock.lastCall![0](() => {}));
};
const event = (at: number, until?: number) => ({ id: 'ficticio', name: 'Encontro fictício', about: '', place: '', audience: 'amigos', tone: 1, at, until } as EventView);

describe.each(['Europe/Lisbon', 'Atlantic/Madeira', 'Atlantic/Azores'])('datas do encontro em %s', zone => {
  it.each([['2027-03-27T18:30', '28 de março'], ['2027-10-30T18:30', '31 de outubro']])('propor o dia seguinte a %s mantém a hora local', (when, next) => {
    start(zone, '2027-01-01T12:00:00Z');
    const at = +new Date(when);
    expect(new Date(at).getTimezoneOffset()).not.toBe(new Date(at + 864e5).getTimezoneOffset());
    const { container } = open({ start: at, name: 'Encontro fictício' });
    fireEvent.click(screen.getByRole('button', { name: 'Propor outro dia' }));
    expect(screen.getByRole('button', { name: `Ou então: ${next}, 18:30` })).toBeTruthy();
    fireEvent.submit(container.querySelector('form')!);
    const offset = when.includes('03-27') ? 23 : 25;
    expect(spies.mutate.mock.calls[0]![0]).toMatchObject({ at, days: [at, at + offset * 3600000] });
  });
  it('adiar para a semana seguinte mantém a hora e propõe outro dia à mesma hora', () => {
    start(zone, '2027-01-01T12:00:00Z');
    open({ later: true, event: event(+new Date('2027-03-21T18:30')) });
    expect(screen.getByRole('button', { name: 'Começa: 28 de março, 18:30' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ou então: 29 de março, 18:30' })).toBeTruthy();
  });
  it('não muda a segunda ocorrência de uma hora repetida ao editar um encontro existente', () => {
    start(zone, '2027-01-01T12:00:00Z');
    const at = +new Date('2027-10-31T01:30:00Z'), until = +new Date('2027-10-31T01:45:00Z');
    const { container } = open({ event: event(at, until) });
    fireEvent.submit(container.querySelector('form')!);
    expect(spies.mutate).toHaveBeenCalledOnce();
    expect(spies.mutate.mock.calls[0]![0]).toMatchObject({ at, until });
  });
  it.each([['Primeira', '2027-10-31T00:30:00Z'], ['Segunda', '2027-10-31T01:30:00Z']])('a hora repetida é escolhida explicitamente: %s ocorrência', async (choice, instant) => {
    start(zone, '2027-01-01T12:00:00Z');
    const hour = zone === 'Atlantic/Azores' ? '00:30' : '01:30';
    const at = +new Date(`2027-10-30T${hour}`);
    const { container } = open({ start: at, name: 'Encontro fictício' });
    fireEvent.click(screen.getByRole('button', { name: 'Propor outro dia' }));
    fireEvent.submit(container.querySelector('form')!);
    expect(spies.mutate).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toContain('acontece duas vezes');
    fireEvent.click(screen.getByRole('combobox', { name: 'Hora repetida da proposta 1' }));
    fireEvent.click(await screen.findByRole('option', { name: new RegExp(`^${choice} ocorrência`), hidden: true }));
    fireEvent.submit(container.querySelector('form')!);
    expect(spies.mutate.mock.calls[0]![0]).toMatchObject({ at, days: [at, +new Date(instant)] });
  });
  it('um dia normal continua a preservar a hora e usa 24 horas decorridas', () => {
    start(zone, '2027-01-01T12:00:00Z');
    const at = +new Date('2027-02-02T18:30');
    const { container } = open({ start: at, name: 'Encontro fictício' });
    fireEvent.click(screen.getByRole('button', { name: 'Propor outro dia' }));
    expect(screen.getByRole('button', { name: 'Ou então: 3 de fevereiro, 18:30' })).toBeTruthy();
    fireEvent.submit(container.querySelector('form')!);
    expect(spies.mutate.mock.calls[0]![0]).toMatchObject({ at, days: [at, at + 864e5] });
  });
  it('não transforma automaticamente uma proposta numa hora diferente quando o relógio salta', () => {
    start(zone, '2027-01-01T12:00:00Z');
    const gapHour = zone === 'Atlantic/Azores' ? '00:30' : '01:30';
    const { container } = open({ start: +new Date(`2027-03-27T${gapHour}`), name: 'Encontro fictício' });
    fireEvent.click(screen.getByRole('button', { name: 'Propor outro dia' }));
    expect(screen.getByRole('button', { name: `Ou então: 28 de março, ${gapHour}` })).toBeTruthy();
    fireEvent.submit(container.querySelector('form')!);
    expect(spies.mutate).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toContain('hora não existe');
  });
});
