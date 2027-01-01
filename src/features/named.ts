import { t } from '../lib/i18n';
import { firstName } from '../lib/util';

/** «Ana», «Ana e Rui», «Ana, Rui e mais 3». */
export const named = (who: { name: string }[], n = who.length) => { const [a, b] = who.map((p) => firstName(p.name)); return !b ? a ?? '' : n > 2 ? t('{a}, {b} e mais {n}', { a: a!, b, n: n - 2 }) : t('{a} e {b}', { a: a!, b }); };
