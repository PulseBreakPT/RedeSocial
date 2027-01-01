import { afterEach, expect, it, vi } from 'vitest';
import { bloom, derrama, escolheu, origem, passagem, pressed, quadro } from './bloom';

vi.mock('./motion', () => ({ still: () => false })); vi.mock('../lib/prefs', () => ({ getPrefs: () => ({ efeitos: 'completos' }), saving: () => false }));
afterEach(() => { vi.unstubAllGlobals(); document.body.replaceChildren(); passagem.menu = undefined; });
const at = { x: 300, y: 50, w: 44, h: 44 }, to = { x: 8, y: 300, w: 374, h: 500 };
/** Uma peça no sítio, com os quadros à mão. */
function peca() { const fila: FrameRequestCallback[] = []; let now = performance.now(); vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => fila.push(f)); vi.stubGlobal('cancelAnimationFrame', () => {}); const el = document.createElement('div'); el.animate = vi.fn() as never; el.getBoundingClientRect = () => ({ left: to.x, top: to.y, width: to.w, height: to.h }) as DOMRect; document.body.append(el); return { el, corre(n: number) { while (n-- && fila.length) fila.shift()!(now += 16); return fila.length; } }; }

it('sem animação disponível, acaba logo', () => { const end = vi.fn(), el = document.createElement('div'); expect(bloom(el, at, false, end)).toBe(false); expect(end).toHaveBeenCalledOnce(); });
it('nasce no botão, enche até ao sítio e no fim não deixa nada para trás', () => {
  const p = peca(), end = vi.fn(); expect(derrama(p.el, at, to, false, end)).toBe(true); expect(quadro(p.el)).toEqual(at); expect(p.el.style.clipPath).toContain('path('); p.corre(8); expect(quadro(p.el)!.h).toBeGreaterThan(60); expect(end).not.toHaveBeenCalled();
  expect(p.corre(400)).toBe(0); expect(end).toHaveBeenCalledOnce(); expect(quadro(p.el)).toBeUndefined(); expect(p.el.style.clipPath).toBe(''); expect('liquida' in p.el.dataset).toBe(false);
});
it('mudar de ideias a meio parte de onde vai, sem saltar', () => { const p = peca(); derrama(p.el, at, to); p.corre(8); const meio = quadro(p.el)!; derrama(p.el, to, at, true); expect(quadro(p.el)).toEqual(meio); });
it('o que se escolhe num menu nasce do botão do menu, e não da linha que já não existe', () => {
  const b = document.createElement('button'), menu = document.createElement('div'), linha = document.createElement('button'); menu.className = 'lm'; menu.append(linha); document.body.append(b, menu);
  b.addEventListener('click', pressed); linha.addEventListener('click', pressed); b.click(); expect(origem()!.el).toBe(b); linha.click(); expect(origem()!.el).toBe(b); escolheu(at, { box: () => to, end() {} }); expect(origem()!.box).toEqual(at); expect(passagem.menu!.box()).toEqual(to);
});
it('a mesma caixa fecha e volta a abrir inteira: o que desbotou ao sair não fica', () => {
  const p = peca(), feitas: { cancel: ReturnType<typeof vi.fn> }[] = []; p.el.animate = vi.fn(() => { const a = { cancel: vi.fn() }; feitas.push(a); return a; }) as never;
  bloom(p.el, at, false); p.corre(400); expect(feitas).toHaveLength(1); bloom(p.el, at, true); expect(feitas[0]!.cancel).toHaveBeenCalledOnce(); p.corre(400); expect(p.el.style.clipPath).toBe(''); expect('liquida' in p.el.dataset).toBe(false);
});
