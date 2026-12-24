// As festas que mudam de dia todos os anos. Quase todas se contam a partir da Páscoa.
import { DAY } from './text';

/** Domingo de Páscoa desse ano, à meia-noite UTC (cálculo de Meeus, Jones e Butcher). */
function easter(y: number) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - (b >> 2) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30, l = (32 + 2 * (b % 4) + 2 * (c >> 2) - h - (c % 4)) % 7, n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
  return Date.UTC(y, Math.floor(n / 31) - 1, (n % 31) + 1);
}
/** O que um dia tem para festejar: `fixed` pela data ('5-1'), `moving` pelos dias a contar da Páscoa, `mother` no primeiro domingo de maio.
 *  Quando calham duas no mesmo dia, ganham a Páscoa, o Carnaval e a mãe; depois a data certa; só no fim as restantes. */
export function feast(y: number, m: number, d: number, { fixed, moving, mother }: { fixed: Record<string, string>; moving: Record<number, string>; mother: string }) {
  const k = Math.round((Date.UTC(y, m - 1, d) - easter(y)) / DAY);
  if (m === 5 && d < 8 && new Date(Date.UTC(y, 4, d)).getUTCDay() === 0) return mother;
  return k === 0 || k === -47 ? moving[k] : (fixed[`${m}-${d}`] ?? moving[k]);
}
