// Versão datada e identificada pelo conteúdo dos documentos legais. O teste de arquivo impede
// alterações de conteúdo mantendo o mesmo identificador, inclusive no mesmo dia.
import { as, notify, type Ctx } from './ctx';

export const TERMS_DATE = '2026-12-27';
export const TERMS = '2026-12-27.67e26d63de1a9ff4';
export function tellTerms(x: Ctx, id: string) {
  const u=x.db.users.get(id);
  if (!u || u.demo || u.termsAccepted?.v===TERMS || u.termsNotice?.v===TERMS) return;
  notify(as(x, 'sistema'), id, 'termos', {href:'/termos',key:TERMS});
  // Criado na lista autenticada, não prova leitura, concordância ou consentimento RGPD.
  if(x.db.notices.by('key',`${id}:termos:${TERMS}`).length) x.db.users.patch(id,{termsNotice:{v:TERMS,at:x.now}});
}
