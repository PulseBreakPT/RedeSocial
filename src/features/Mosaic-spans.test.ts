import { expect, it } from 'vitest';
import { spans } from './Mosaic';
/** Pousa os azulejos como o navegador: o primeiro ocupa duas filas com três colunas. */
function gaps(n: number, cols: number) {
  const taken = new Set<number>(), list = spans(n, cols);
  list.forEach((w, i) => {
    const h = i === 0 && cols === 3 && w < 3 ? 2 : 1;
    for (let at = 0; ; at++) {
      const cells = Array.from({ length: w * h }, (_, k) => at + (k % w) + Math.floor(k / w) * cols);
      if ((at % cols) + w <= cols && cells.every((k) => !taken.has(k))) { cells.forEach((k) => taken.add(k)); break; }
    }
  });
  return Math.max(...taken) + 1 - taken.size + ((cols - ((Math.max(...taken) + 1) % cols)) % cols);
}
it('o mosaico fecha sem buracos, seja qual for o número de publicações', () => {
  for (const cols of [2, 3]) for (let n = 1; n <= 40; n++) expect([cols, n, gaps(n, cols)]).toEqual([cols, n, 0]);
});
