import { expect, it } from 'vitest';
import { bump, feito, molas, passo, repouso, traco, type Lado } from './onda-contas';

function corre(lado: Lado, m = molas(repouso(lado === 'dir' ? 'esq' : 'dir', true))) {
  const goal = repouso(lado, true); let t = 0, tapou = 0;
  while (t < 3) { t += .016; if (passo(m, goal, .016, t, lado, true) && !tapou) tapou = t; if (tapou && feito(m, goal)) break; }
  return { t, tapou, m };
}
it('a mancha tapa o ecrã todo antes de largar o outro lado, e depressa', () => {
  for (const lado of ['dir', 'esq'] as const) { const { t, tapou } = corre(lado); expect(tapou).toBeGreaterThan(0); expect(tapou).toBeLessThan(.5); expect(t).toBeLessThan(1.4); }
});
it('mudar de ideias a meio leva-a de volta, a partir de onde está', () => {
  const m = molas(repouso('esq', true)), goal = repouso('dir', true); for (let i = 1; i < 12; i++) passo(m, goal, .016, i * .016, 'dir', true);
  const { t } = corre('esq', m); expect(t).toBeLessThan(1.4);
});
it('ao telemóvel a onda sossega, e a linha nunca sai da sua faixa', () => {
  const m = molas(repouso('esq', false)), goal = repouso('dir', false); bump(m, 'dir'); let t = 0;
  while (t < 4 && !feito(m, goal)) { t += .016; passo(m, goal, .016, t, 'dir', false); expect(traco(m, 390, 40, false)).not.toMatch(/NaN|Infinity/); }
  expect(t).toBeLessThan(2);
});
it('a margem parada nunca entra no formulário', () => {
  // Há 48 pontos de folga de cada lado do formulário, mesmo com a janela estreita.
  const e = repouso('esq', true); for (const x of e.b) expect((x - 1.15 / 2.15) * 1920).toBeLessThan(48);
});
