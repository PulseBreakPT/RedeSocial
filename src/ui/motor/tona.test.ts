// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { calma, bate, contorno, ondula } from './mare-contas';
import { cabe, FOLGA, porte, sombras } from './tona';

afterEach(() => { document.body.innerHTML = ''; });
const put = (html: string, w = 120, h = 40) => { document.body.innerHTML = html; const el = document.querySelector('button')!; el.getBoundingClientRect = () => ({ left: 0, top: 0, width: w, height: h }) as DOMRect; return el; };
const b = (css = '', rest = '') => `<button ${rest} style="position:relative;overflow:visible;border:0 solid;border-radius:99px;clip-path:none;${css}">a</button>`;
const ys = (d: string) => [...d.matchAll(/-?\d+\.\d+ (-?\d+\.\d+)/g)].map((m) => +m[1]!);

it('só é de água o que tem forma de botão e espaço para ela subir', () => {
  expect(cabe(put(b()))).toBe(true); expect(cabe(put(b('border:1px solid red')))).toBe(true);
  for (const css of ['border-radius:0', 'overflow:hidden', 'clip-path:circle(5px)', 'border:1px dashed red', 'border:4px solid red']) expect(cabe(put(b(css))), css).toBe(false);
  expect(cabe(put(b(), 600))).toBe(false); expect(cabe(put(b(), 120, 90))).toBe(false); expect(cabe(put(b('', 'role="switch"')))).toBe(false);
});
it('onde já corre uma marca por trás, ou a água é da barra ou do menu, não se põe outra', () => {
  expect(cabe(put(`<nav data-abas>${b()}</nav>`))).toBe(false); expect(cabe(put(`<div class="lm">${b()}</div>`))).toBe(false); expect(cabe(put(`<div>${b('background-color:transparent')}<span data-em="0 0 1 1"></span></div>`))).toBe(false);
});
it('o que está pendurado de fora não muda de sítio', () => { document.body.innerHTML = '<button style="position:static;overflow:visible;border:0 solid;border-radius:9px;clip-path:none"><i style="position:absolute"></i></button>'; const el = document.querySelector('button')!; el.getBoundingClientRect = () => ({ width: 100, height: 40 }) as DOMRect; expect(cabe(el)).toBe(false); });
it('a sombra que cai cá fora fica, e a luz da aresta passa para a água', () => {
  expect(sombras('none')).toEqual({ fora: 'none', aresta: undefined });
  expect(sombras('rgba(255, 255, 255, 0.34) 0px 1px 0px 0px inset, rgba(0, 0, 0, 0.14) 0px -1px 0px 0px inset, rgba(0, 0, 0, 0.1) 0px 1px 2px 0px')).toEqual({ fora: 'rgba(0, 0, 0, 0.1) 0px 1px 2px 0px', aresta: 'rgba(255, 255, 255, 0.34)' });
});
it('parado, o contorno é o do botão, com os cantos dele; a mexer, nunca sai da folga', () => {
  for (const [w, h, raio] of [[40, 40, 20], [72, 32, 99], [48, 44, 16], [300, 56, 12]] as const) {
    const feitio = { topo: FOLGA, fundo: 4, raio }, flat = ys(contorno(w, h, () => 0, feitio)); expect(Math.min(...flat)).toBe(FOLGA); expect(Math.max(...flat)).toBe(FOLGA + h);
    const all = ys(contorno(w, h, () => 99, feitio)); expect(Math.min(...all)).toBeGreaterThanOrEqual(2); expect(contorno(w, h, () => 99, feitio)).not.toMatch(/NaN|Infinity/);
  }
});
it('num botão pequeno a pancada é mais leve', () => { expect(porte(40, 40)).toBeLessThan(porte(200, 48)); expect(porte(20, 20)).toBe(.55); let a = bate(calma(), .5, 70 * porte(40, 40)); let top = 0; for (let i = 0; i < 200; i++) { a = ondula(a, 1 / 60); top = Math.max(top, ...a.h.map(Math.abs)); } expect(top).toBeLessThan(FOLGA); });
