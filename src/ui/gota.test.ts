import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { daBarra, doSino, pinga } from './gota';

const at = (el: HTMLElement, x: number, y: number, w: number, h: number) => { el.getBoundingClientRect = () => new DOMRect(x, y, w, h); return el; };
const put = (mark: string) => { const el = document.createElement('div'); el.setAttribute(mark, ''); document.body.append(el); return el; };
beforeEach(() => { vi.stubGlobal('innerHeight', 800); vi.stubGlobal('innerWidth', 400); });
afterEach(() => { document.body.replaceChildren(); vi.unstubAllGlobals(); });

it('o que os outros fizeram cai do sino, ou do cimo do ecrã se ele não se vir', () => {
  const card = at(document.createElement('div'), 12, 8, 376, 64), bell = at(put('data-sino'), 340, 10, 40, 40);
  expect(doSino(card)).toEqual({ x: 344, y: 14, w: 32, h: 32 });
  at(bell, 340, -60, 40, 40); expect(doSino(card)).toEqual({ x: 184, y: -32, w: 32, h: 32 });
});
it('o que tu fizeste sobe da barra de baixo; longe dela, nasce por baixo do próprio aviso', () => {
  at(put('data-abas'), 16, 720, 368, 64); const card = at(document.createElement('div'), 100, 640, 200, 56);
  expect(daBarra(card)).toEqual({ x: 180, y: 728, w: 40, h: 40 });
  expect(daBarra(at(card, 100, 64, 200, 56)).y).toBe(144);
});
it('sem movimento, o aviso aparece logo inteiro e não deixa cópias na página', () => {
  document.documentElement.dataset.calmo = '1'; const card = at(put('data-x'), 0, 0, 200, 56), end = pinga(daBarra)(card);
  expect(card.style.visibility).toBe(''); end?.(); card.remove(); expect(document.querySelector('[data-sai]')).toBeNull(); delete document.documentElement.dataset.calmo;
});
