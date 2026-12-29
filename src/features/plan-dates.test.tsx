// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openPlan } from './Plan';

const spies = vi.hoisted(() => ({ show: vi.fn(), rpc: vi.fn() }));
vi.mock('../ui/modal', async original => ({ ...await original<typeof import('../ui/modal')>(), show: spies.show }));
vi.mock('../api/backend', async original => ({ ...await original<typeof import('../api/backend')>(), rpc: spies.rpc }));
vi.mock('../api/feedInsertion',()=>({addToFeed:vi.fn()}));
vi.mock('../api/queries', async original => ({ ...await original<typeof import('../api/queries')>(), touch: vi.fn() }));
vi.mock('../ui/Dialog', () => ({ Dialog: ({ children, foot }: { children: ReactNode; foot: ReactNode }) => <>{children}{foot}</> }));
// Use the civil-time strings emitted by the shared date/time picker.
vi.mock('../ui/When', () => ({ When: ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => <input aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} /> }));
const originalZone = process.env.TZ;
afterEach(() => {
  cleanup(); vi.clearAllMocks(); vi.useRealTimers(); vi.unstubAllGlobals();
  if (originalZone === undefined) delete process.env.TZ; else process.env.TZ = originalZone;
});
const start = (tz: string, now: string, date?: number) => {
  process.env.TZ = tz;
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(now));
  spies.rpc.mockResolvedValue({ id: 'sintetico' });
  openPlan(date === undefined ? {} : { date });
  return render(spies.show.mock.lastCall![0](() => {}));
};
const submit = () => fireEvent.submit(document.querySelector('form')!);
const hour = (value: string) => fireEvent.change(screen.getByLabelText('Hora'), { target: { value } });
const saved = () => spies.rpc.mock.calls.filter(([name]) => name === 'saveEvent');

describe.each(['Europe/Lisbon', 'Atlantic/Madeira', 'Atlantic/Azores'])('marcação rápida em %s', zone => {
  const changeHour = zone === 'Atlantic/Azores' ? '00:30' : '01:30';
  it('não marca automaticamente uma hora inexistente', () => {
    start(zone, '2027-03-26T12:00', +new Date('2027-03-28T12:00Z'));
    hour(changeHour); submit();
    expect(saved()).toHaveLength(0);
    expect(screen.getByRole('alert').textContent).toContain('hora não existe');
  });
  it.each([['Primeira', '2027-10-31T00:30:00Z'], ['Segunda', '2027-10-31T01:30:00Z']])('a hora repetida exige escolha: %s', async (choice, instant) => {
    start(zone, '2027-10-29T12:00', +new Date('2027-10-31T12:00Z'));
    hour(changeHour); submit();
    expect(saved()).toHaveLength(0);
    expect(screen.getByRole('alert').textContent).toContain('acontece duas vezes');
    fireEvent.click(screen.getByRole('combobox', { name: /Hora repetida/ }));
    fireEvent.click(await screen.findByRole('option', { name: new RegExp(`^${choice} ocorrência`), hidden: true }));
    submit();
    expect(saved()[0]?.[1]).toMatchObject({ at: +new Date(instant) });
    await waitFor(() => expect(spies.rpc).toHaveBeenCalledWith('publish', expect.anything()));
  });
  it('não altera um dos dias da votação para outra hora', () => {
    start(zone, '2027-03-27T00:00');
    hour(changeHour);
    fireEvent.click(screen.getByRole('switch', { name: 'Escolhemos o dia em conjunto' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hoje' }));
    fireEvent.click(screen.getByRole('button', { name: 'Amanhã' }));
    submit();
    expect(saved()).toHaveLength(0);
    expect(screen.getByRole('alert').textContent).toContain('hora não existe');
  });
  it('escolhe a ocorrência por dia de votação sem alterar o outro', async () => {
    start(zone, '2027-10-30T00:00');
    hour(changeHour);
    fireEvent.click(screen.getByRole('switch', { name: 'Escolhemos o dia em conjunto' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hoje' }));
    fireEvent.click(screen.getByRole('button', { name: 'Amanhã' }));
    submit();
    expect(saved()).toHaveLength(0);
    fireEvent.click(screen.getByRole('combobox', { name: /Hora repetida/ }));
    fireEvent.click(await screen.findByRole('option', { name: /^Segunda ocorrência/, hidden: true }));
    submit();
    const at = +new Date(`2027-10-30T${changeHour}`);
    expect(saved()[0]?.[1]).toMatchObject({ at, days: [at, +new Date('2027-10-31T01:30Z')] });
    await waitFor(() => expect(spies.rpc).toHaveBeenCalledWith('publish', expect.anything()));
  });
  it('conserva a hora local e intervalos de 23/25/24 horas numa votação', async () => {
    for (const [now, duration] of [['2027-03-27T12:00', 23], ['2027-10-30T12:00', 25], ['2027-02-02T12:00', 24]] as const) {
      start(zone, now);
      hour('18:30');
      fireEvent.click(screen.getByRole('switch', { name: 'Escolhemos o dia em conjunto' }));
      fireEvent.click(screen.getByRole('button', { name: 'Hoje' }));
      fireEvent.click(screen.getByRole('button', { name: 'Amanhã' }));
      submit();
      const at = +new Date(now.replace('12:00', '18:30'));
      expect(saved().at(-1)?.[1]).toMatchObject({ at, days: [at, at + duration * 3600000] });
      await waitFor(() => expect(spies.rpc).toHaveBeenCalledWith('publish', expect.anything()));
      cleanup(); vi.clearAllMocks(); vi.useRealTimers();
    }
  });
});
