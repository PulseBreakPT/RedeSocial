// @vitest-environment node
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { appRoutes, entryRoute, openRoutes } from './routes';

const parts = readFileSync('docs/regras-das-paginas.md', 'utf8').split(/^## /m).slice(1).map((p) => ({ path: /`([^`]+)`/.exec(p.split('\n')[0]!)![1]!, kinds: p.split(/^\*\*(?:Inteligência|Lógica)\*\*$/m).slice(1).map((k) => [...k.matchAll(/^(\d)\. (.+)$/gm)]) }));
it('cada página tem cinco regras de inteligência e cinco de lógica', () => {
  const paths = [...appRoutes, entryRoute, ...openRoutes].map((r) => (r.path === '*' ? '*' : `/${(r.path ?? '').replace(/^\//, '')}`));
  expect(parts.map((p) => p.path).sort()).toEqual([...new Set(paths)].sort());
  for (const p of parts) { expect(p.kinds.map((k) => k.map((m) => m[1]).join('')), p.path).toEqual(['12345', '12345']); const all = p.kinds.flat().map((m) => m[2]!); expect(new Set(all).size, p.path).toBe(10); }
});
it('o inventário tem todas as rotas, uma vez cada, com o que mudou em cada uma', () => {
  const text = readFileSync('docs/inventario-das-rotas.md', 'utf8'), rows = text.split(/^### /m).slice(1).map((p) => ({ path: /`([^`]+)`/.exec(p)![1]!, news: [...p.split(/^## /m)[0]!.matchAll(/^- (.+)$/gm)].map((m) => m[1]!) }));
  expect(rows.map((r) => r.path).sort()).toEqual(parts.map((p) => p.path).sort());
  for (const r of rows) { expect(r.news.length, r.path).toBeGreaterThan(0); expect(new Set(r.news).size, r.path).toBe(r.news.length); }
  // A conta do princípio é a verdadeira.
  expect(text).toContain(`São ${rows.length} rotas, ${new Set(rows.flatMap((r) => r.news)).size} melhorias diferentes e ${rows.flatMap((r) => r.news).length} contando`);
});
