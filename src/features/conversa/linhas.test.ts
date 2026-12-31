import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('../../lib/touch', () => ({ feel: vi.fn() }));
vi.mock('../../ui/motion', () => ({ still: () => true }));
const { deslizar, lados, puxada } = await import('./linhas');
let li: HTMLElement, ler: ReturnType<typeof vi.fn<() => void>>, arrumar: ReturnType<typeof vi.fn<() => void>>;
const dedo = (tipo: string, x: number, y = 30) => dispatchEvent(Object.assign(new Event(tipo), { pointerId: 1, clientX: x, clientY: y }));
const puxa = (ate: number, o = { porLer: true, arquivada: false }) => { deslizar(li, 1, 200, 30, ...lados(o, { ler, arrumar })); for (let i = 1; i < 11; i++) dedo('pointermove', 200 + (ate * i) / 10); };
beforeEach(() => { vi.useFakeTimers(); ler = vi.fn(); arrumar = vi.fn(); li = document.createElement('li'); li.innerHTML = '<a href="#x">Inês</a>'; document.body.append(li); });
afterEach(() => { li.remove(); vi.useRealTimers(); });

it('só arruma se se largar depois do ponto em que o ícone acende', () => {
  puxa(-60); expect(li.querySelector('.l-fundo')?.textContent).toBe('Arquivar'); dedo('pointerup', 140); vi.runAllTimers(); expect(arrumar).not.toHaveBeenCalled(); expect(li.querySelector('.l-fundo')).toBeNull();
  puxa(-120); expect(li.querySelector('.l-fundo[data-certo]')).not.toBeNull(); dedo('pointerup', 80); vi.runAllTimers(); expect(arrumar).toHaveBeenCalledOnce(); expect(ler).not.toHaveBeenCalled(); expect(li.style.height).toBe('');
});
it('para a direita marca como lida, e diz sempre o que vai fazer', () => {
  puxa(120); expect(li.querySelector('.l-fundo')?.textContent).toBe('Marcar como lida'); dedo('pointerup', 320); vi.runAllTimers(); expect(ler).toHaveBeenCalledOnce(); expect(arrumar).not.toHaveBeenCalled();
  expect(lados({ porLer: false, arquivada: true }, { ler, arrumar }).map((l) => l.nome)).toEqual(['Tirar do arquivo', 'Marcar por ler']);
});
it('percorrer a lista, ou o sistema ficar com o dedo, não faz nada', () => {
  deslizar(li, 1, 200, 30, ...lados({ porLer: true, arquivada: false }, { ler, arrumar })); dedo('pointermove', 196, 60); dedo('pointermove', 60, 60); dedo('pointerup', 60, 60);
  puxa(-120); dedo('pointercancel', 80); vi.runAllTimers(); expect(arrumar).not.toHaveBeenCalled(); expect(ler).not.toHaveBeenCalled(); expect(li.dataset.puxa).toBeUndefined();
});
it('o toque que arrastou não abre a conversa, mas o seguinte abre', () => {
  const abriu = vi.fn((e: Event) => e.preventDefault()); li.querySelector('a')!.addEventListener('click', abriu);
  puxa(-60); dedo('pointerup', 140); li.querySelector('a')!.click(); expect(abriu).not.toHaveBeenCalled(); vi.runAllTimers(); li.querySelector('a')!.click(); expect(abriu).toHaveBeenCalledOnce();
});
it('resiste a partir do ponto certo', () => { expect(puxada(50)).toBe(50); expect(puxada(-88)).toBe(-88); expect(puxada(-188)).toBeCloseTo(-123); });
