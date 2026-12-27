// Versão datada e identificada pelo conteúdo dos documentos legais. O teste de arquivo impede
// alterações de conteúdo mantendo o mesmo identificador, inclusive no mesmo dia.
import { as, notify, changed, need, write, type Ctx } from './ctx';
import { bool, Fault, obj, text } from './schema';

export const HELD_TERMS_DUE=8_640_000_000_000_000;
import { TERMS } from './termsVersion';
export { TERMS, TERMS_DATE } from './termsVersion';
export function tellTerms(x: Ctx, id: string) {
  const u=x.db.users.get(id);
  if (!u || u.demo || u.termsAccepted?.v===TERMS || u.termsNotice?.v===TERMS) return;
  notify(as(x, 'sistema'), id, 'termos', {href:u.termsAccepted?.v ? '/termos?desde='+encodeURIComponent(u.termsAccepted.v)+'#alteracoes' : '/termos#alteracoes',key:TERMS});
  // Criado na lista autenticada, não prova leitura, concordância ou consentimento RGPD.
  if(x.db.notices.by('key',`${id}:termos:${TERMS}`).length) x.db.users.patch(id,{termsNotice:{v:TERMS,at:x.now}});
}

/** Transição deliberada e idempotente; só aceita a versão atualmente publicada. */
export const termsOps = {
  acceptTerms: write('me',obj({version:text(80,1),accepted:bool}),(x,i)=>{
    if(!i.accepted||i.version!==TERMS)throw new Fault('Lê e aceita a versão atual dos Termos e das Regras da comunidade.');
    const u=need(x.db.users.get(x.me));
    if(u.termsAccepted?.v!==TERMS){
      // A aceitação não significa reenviar conteúdo previamente programado.
      if(x.env.requireTermsForUgc){
        for(const m of x.db.messages.by('due','sim'))if(m.from===u.id&&m.due)x.db.messages.patch(m.id,{termsHold:true,due:HELD_TERMS_DUE});
        for(const p of x.db.posts.by('author',u.id))if(p.status==='agendado')x.db.posts.patch(p.id,{status:'rascunho'});
      }
      x.db.users.patch(u.id,{termsAccepted:{v:TERMS,at:x.now}});changed(x,[u.id],'me','chats','posts');
    }
    return {version:TERMS};
  },true)
};
