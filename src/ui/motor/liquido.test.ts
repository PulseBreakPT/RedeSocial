// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { pour } from '../motion';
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
