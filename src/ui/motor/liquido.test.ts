// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { gota, pour } from '../motion';
import { jelly, kindOf, reach } from './liquido';

afterEach(() => { document.body.innerHTML = ''; });
const box = { left: 100, top: 50, width: 120, height: 40 };
const put = (html: string) => { document.body.innerHTML = html; const el = document.body.firstElementChild as HTMLElement; el.getBoundingClientRect = () => box as DOMRect; return el; };

it('a gota enche a peça toda, entre por onde entrar', () => { for (const [x, y] of [[100, 50], [220, 90], [160, 70], [0, 0], [900, 900]] as const) { const p = reach(box, x, y); for (const [cx, cy] of [[0, 0], [120, 0], [0, 40], [120, 40]] as const) expect(Math.hypot(cx - p.x, cy - p.y)).toBeLessThan(p.far); } });
it('a gelatina acaba direita e nunca estica mais do que uns pontos', () => { for (const w of [32, 120, 400]) { const k = jelly(w, 40); expect(k.at(-1)!.scale).toBe('1.000 1.000'); for (const { scale } of k.slice(1)) expect(Math.abs(Number(String(scale).split(' ')[0]) - 1) * w).toBeLessThanOrEqual(5.5); } });
it('a marca parte de onde está, chega ao sítio e, a meio, está mais comprida e mais fina', () => {
  for (const [a, b] of [[[0, 0, 80, 36], [200, 0, 80, 36]], [[200, 0, 80, 36], [0, 0, 80, 36]]] as const) {
    const k = pour(a, b), of = (n: number) => String(k[n]!.transform).match(/-?[\d.]+/g)!.map(Number); expect(of(0)).toEqual([a[0] - b[0], 0, 1, 1]); expect(k.at(-1)!.transform).toBe('none'); expect(of(5)[2]).toBeGreaterThan(1.3); expect(of(5)[3]).toBeLessThan(.95);
    for (let n = 0; n < 12; n++) { const [x, , w] = of(n); expect(x! + b[0]).toBeGreaterThanOrEqual(-.2); expect(x! + b[0] + w! * 80).toBeLessThanOrEqual(280.5); }
  }
});
it('só leva gota o que tem forma de botão; as ligações sublinhadas levam linha', () => {
  expect(kindOf(put('<button style="position:relative;border-radius:99px">a</button>'))).not.toBe('fio'); expect(kindOf(put('<button>a</button>'))).toBe('');
  expect(kindOf(put('<a href="#" style="text-decoration-line:underline;background-image:none">a</a>'))).toBe('fio');
  document.body.innerHTML = '<div data-abas><button style="position:relative;border-radius:8px">a</button></div>'; const in1 = document.querySelector('button')!; in1.getBoundingClientRect = () => box as DOMRect; expect(kindOf(in1)).toBe('');
});
it('a gota com pescoço tem sempre o mesmo desenho, para se poder animar, e nunca sai da caixa', () => {
  for (const [a, b] of [[[0, 0, 80, 36], [200, 0, 60, 36]], [[200, 0, 80, 36], [0, 0, 80, 36]], [[0, 0, 240, 48], [0, 300, 240, 64]], [[0, 300, 240, 48], [0, 0, 240, 48]]] as const) {
    const u = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0] + a[2], b[0] + b[2]), Math.max(a[1] + a[3], b[1] + b[3])] as const, feitio = new Set<string>();
    for (let n = 0; n <= 20; n++) { const d = gota(a, b, n / 20, 12, u); expect(d).not.toMatch(/NaN|Infinity|e-/); feitio.add(d.replace(/-?[\d.]+/g, '')); const all = d.match(/-?[\d.]+/g)!.map(Number); for (let k = 0; k < all.length; k += 2) { expect(all[k]!).toBeGreaterThanOrEqual(-.2); expect(all[k]!).toBeLessThanOrEqual(u[2] + .2); expect(all[k + 1]!).toBeGreaterThanOrEqual(-.2); expect(all[k + 1]!).toBeLessThanOrEqual(u[3] + .2); } }
    expect(feitio.size).toBe(1);
  }
});
