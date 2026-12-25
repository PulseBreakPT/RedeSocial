// Versão em vigor dos Termos e da Política de privacidade. Ao mudar qualquer um deles de forma que conte, muda-se
// esta data: quem já tem conta recebe um aviso, uma só vez.
import { as, notify, type Ctx } from './ctx';

export const TERMS = '2026-12-25';
export function tellTerms(x: Ctx, id: string) {
  const u = x.db.users.get(id); if (!u || u.demo || u.terms?.v === TERMS) return; x.db.users.patch(id, { terms: { v: TERMS, at: x.now } });
  notify(as(x, 'sistema'), id, 'termos', { href: '/termos', key: TERMS });
}
