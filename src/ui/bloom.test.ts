import { expect, it, vi } from 'vitest';
import { bloom, folded } from './bloom';

vi.mock('./motion', () => ({ still: () => false }));
const at = { x: 300, y: 50, w: 44, h: 44 };
it('fechado, o menu cabe no botão e está em cima dele', () => {
  // Menu por baixo do botão, encostado à direita: sobe até ao botão e fica do tamanho dele.
  expect(folded({ left: 104, top: 98, width: 240, height: 300 }, at)).toEqual({ transform: 'translate(0px, -48px)', clipPath: 'inset(0px 0px 256px 196px round 22px)' });
});
it('sem animação disponível, acaba logo', () => { const end = vi.fn(), el = document.createElement('div'); expect(bloom(el, at, false, end)).toBe(false); expect(end).toHaveBeenCalledOnce(); });
