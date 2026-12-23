import { memberOf, notify, as, type Ctx } from './ctx';
/** Nível dentro de um grupo. Só sobe por participar: não se perde por faltar nem se compra. */
export const levelOf = (points: number) => Math.floor(Math.sqrt(points / 10)) + 1;
export function addPoints(x: Ctx, group: string, who: string, n: number) {
  const m = memberOf(x, group, who); if (!m) return; const points = m.points + n; x.db.members.patch(m.id, { points });
  if (levelOf(points) > levelOf(m.points)) notify(as(x, who), who, 'nivel', { href: `/grupos/${group}`, name: `nível ${levelOf(points)} em ${x.db.groups.get(group)?.name}` });
}
