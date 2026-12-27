// Versão em vigor dos Termos e da Política de privacidade. Ao mudar qualquer um deles de forma que conte, muda-se
// esta data: quem já tem conta recebe um aviso, uma só vez.
import { as, notify, type Ctx } from './ctx';

export const TERMS = '2026-12-27';
export function tellTerms(x: Ctx, id: string) {
  const u=x.db.users.get(id);
  if (!u || u.demo || u.termsAccepted?.v===TERMS || u.termsNotice?.v===TERMS) return;
  notify(as(x, 'sistema'), id, 'termos', {href:'/termos',key:TERMS});
  // Criado na lista autenticada, não prova leitura, concordância ou consentimento RGPD.
  if(x.db.notices.by('key',`${id}:termos:${TERMS}`).length) x.db.users.patch(id,{termsNotice:{v:TERMS,at:x.now}});
}
