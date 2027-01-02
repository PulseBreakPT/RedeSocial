/** Dados estritamente públicos aprovados para divulgação. Nunca introduzir dados pessoais
 * não autorizados, credenciais, mensagens de teste ou provas privadas neste ficheiro.
 * RGPD 13/14; DSA 11/12 e DL 7/2004 art. 10.º quando aplicáveis.
 */
export const OWNER = {
  name: '', address: '', email: 'geral@lusorae.pt', authorities: 'autoridades@lusorae.pt', privacy: 'privacidade@lusorae.pt', childSafety: 'seguranca-infantil@lusorae.pt', nif: '', registry: '',
  host: 'Hostinger — VPS em França (Paris), beta privada; demonstração estática no GitHub Pages.',
};
/** Sem nome e morada do responsável, o servidor real não aceita pessoas novas (RGPD, art. 13.º, n.º 1, a). */
export const OWNER_MISSING = !OWNER.name.trim() || !OWNER.address.trim();
/** A disponibilidade é diferente da configuração. Uma caixa comum pode servir vários fins
 * mas requer confirmação explícita por finalidade, correspondente ao endereço publicado.
 * Uma referência de revisão não comprova por si só entrega, resposta ou conformidade.
 */
export type ContactRole = 'utilizadores'|'privacidade'|'autoridades'|'seguranca-infantil';
export type ContactProof = { address:string; reviewDate:string; humanResponse:boolean; languages?:readonly string[] };
export type PublicContactProofs = Partial<Record<ContactRole,ContactProof>>;
// Caixa e aliases criados; entrega técnica não substitui responsável humano validado, nem prova de resposta por finalidade.
export const CONTACT_PROOFS:PublicContactProofs = { privacidade:{address:'privacidade@lusorae.pt',reviewDate:'2026-12-27',humanResponse:true}, 'seguranca-infantil':{address:'seguranca-infantil@lusorae.pt',reviewDate:'2026-12-27',humanResponse:true} };
export function verifiedContact(owner:typeof OWNER,proofs:PublicContactProofs,role:ContactRole){
 const address=(role==='utilizadores'?owner.email:role==='privacidade'?owner.privacy||owner.email:role==='seguranca-infantil'?owner.childSafety:owner.authorities||owner.email).trim();
 const proof=proofs[role];
 if(!/^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(address)||!proof||proof.address!==address||!proof.humanResponse||!/^\d{4}-\d{2}-\d{2}$/.test(proof.reviewDate))return '';
 const at=new Date(proof.reviewDate+'T00:00:00Z');if(!Number.isFinite(+at)||at.toISOString().slice(0,10)!==proof.reviewDate)return '';
 if(role==='autoridades'&&(!proof.languages?.includes('Português')||!proof.languages.includes('Inglês')))return '';
 return address;
}
export const USER_CONTACT=verifiedContact(OWNER,CONTACT_PROOFS,'utilizadores');
export const PRIVACY_CONTACT=verifiedContact(OWNER,CONTACT_PROOFS,'privacidade');
export const AUTHORITY_CONTACT=verifiedContact(OWNER,CONTACT_PROOFS,'autoridades');
export const AUTHORITY_LANGUAGES=AUTHORITY_CONTACT?CONTACT_PROOFS.autoridades?.languages??[]:[];

/** Contacto dedicado: não herda automaticamente um contacto genérico. */
export const CHILD_SAFETY_CONTACT=verifiedContact(OWNER,CONTACT_PROOFS,'seguranca-infantil');
