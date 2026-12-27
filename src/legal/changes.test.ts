import { expect,it } from 'vitest';
import { compareLegalDocuments,previousDocuments } from './changes';
import { DOCS } from './textos';
import { TERMS } from '../../core/termsVersion';
import type { Doc } from './textos';

it('compara a versão exata arquivada e indica o texto concreto alterado',async()=>{
 const before=await previousDocuments('2026-12-27.f69ab59ce7fe9a21');
 expect(before).not.toBeNull();
 const changes=compareLegalDocuments(before!,DOCS);
 const email=changes.find(d=>d.path==='/privacidade'&&d.id==='partilha');
 expect(email?.changes.some(c=>c.after?.includes('Hostinger'))).toBe(true);
 expect(await previousDocuments('2026-12-27')).toBeNull();
 expect(await previousDocuments('../../secrets')).toBeNull();
 const current=await previousDocuments(TERMS);expect(current).not.toBeNull();
 expect(compareLegalDocuments(current!,DOCS)).toEqual([]);
});
it('distingue texto anterior, novo e retirado sem inventar alterações',()=>{
 const make=(body:Doc['parts'][number]['body']):Doc=>({path:'/termos',title:'Termos',lead:'Introdução',short:[],parts:[{id:'p',title:'Regra',body}]});
 const change=compareLegalDocuments([make([{rows:[['A','Antes'],['B','Retirar']]}])],[make([{rows:[['A','Depois'],['C','Introduzir']]}])]);
 expect(change).toHaveLength(1);
 expect(change[0]?.changes).toEqual([{label:'A',before:'Antes',after:'Depois'},{label:'C',after:'Introduzir'},{label:'B',before:'Retirar'}]);
});
