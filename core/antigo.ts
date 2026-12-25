// O Largo já teve carteira, mercado e conteúdo pago. O código saiu; os dados guardados nessa altura podem ainda existir.
// As tabelas que acabaram não chegam a ser lidas. Aqui acerta-se o resto, à medida que entra.
const MONEY = new Set(['subscricao', 'gorjeta', 'compra', 'encomenda']);
/** Devolve a linha como se escreve hoje, ou nada se já não tem lugar. O que era pago não passa a ser de toda a gente: fica só para quem publicou. */
export function modern(table: string, row: unknown): unknown {
  const r = row as Record<string, unknown>;
  if (table === 'notices') return MONEY.has(String(r.kind)) || /^\/(carteira|mercado)(?:[/?]|$)/.test(String(r.href)) ? undefined : row;
  if (table !== 'posts' || !(r.price || r.partner || r.audience === 'subscritores')) return row;
  const { price: _p, partner: _q, ...rest } = r;
  return { ...rest, audience: 'eu' };
}
