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
