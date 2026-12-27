import type { Block, Doc } from './textos';

export type LegalTextChange={ label:string; before?:string; after?:string };
export type LegalSectionChange={ path:string; document:string; section:string; id:string; changes:LegalTextChange[] };
type VersionArchive={version:string;documents:Doc[]};
const sources=import.meta.glob<VersionArchive>('../../docs/conformidade/versoes-legais/*.json',{import:'default'});

/** A data por si só é ambígua; só uma versão arquivada exata permite comparar. */
export async function previousDocuments(version:string):Promise<Doc[]|null>{
  if(!/^\d{4}-\d{2}-\d{2}\.[0-9a-f]{16}$/.test(version))return null;
  const load=sources['../../docs/conformidade/versoes-legais/'+version+'.json'];
  if(!load)return null;
  const archive=await load();
  return archive.version===version&&Array.isArray(archive.documents)?archive.documents:null;
}
type Unit={key:string;label:string;text:string};
function units(body:Block[]):Unit[]{
  return body.flatMap((b,i)=>{
    if(typeof b==='string')return [{key:'p:'+i,label:'Parágrafo '+(i+1),text:b}];
    if('rows' in b)return b.rows.map(([key,text])=>({key:'r:'+i+':'+key,label:key,text}));
    return b.list.map((text,j)=>({key:'l:'+i+':'+j,label:'Ponto '+(j+1),text}));
  });
}
function changes(before:Unit[],after:Unit[]):LegalTextChange[]{
  const old=new Map(before.map(u=>[u.key,u])), next=new Map(after.map(u=>[u.key,u]));
  const result:LegalTextChange[]=[];
  for(const [key,u] of next){const prev=old.get(key);if(prev?.text!==u.text)result.push({label:u.label,...(prev&&{before:prev.text}),after:u.text});}
  for(const [key,u] of old)if(!next.has(key))result.push({label:u.label,before:u.text});
  return result;
}
const summary=(d:Doc):Unit[]=>[{key:'title',label:'Título',text:d.title},{key:'lead',label:'Introdução',text:d.lead},...d.short.map((text,i)=>({key:'short:'+i,label:'Resumo '+(i+1),text}))];

/** Diferenças legíveis, por documento e secção, não uma comparação apenas de datas ou títulos. */
export function compareLegalDocuments(before:Doc[],after:Doc[]):LegalSectionChange[]{
  const old=new Map(before.filter(d=>!d.guide).map(d=>[d.path,d])), next=new Map(after.filter(d=>!d.guide).map(d=>[d.path,d]));
  const result:LegalSectionChange[]=[];
  for(const path of new Set([...old.keys(),...next.keys()])){
    const a=old.get(path),b=next.get(path),document=b?.title??a!.title;
    const add=(id:string,section:string,changes:LegalTextChange[])=>{if(changes.length)result.push({path,document,section,id,changes});};
    add('', 'Resumo e identificação do documento',changes(a?summary(a):[],b?summary(b):[]));
    const prior=new Map(a?.parts.map(p=>[p.id,p])), recent=new Map(b?.parts.map(p=>[p.id,p]));
    for(const id of new Set([...prior.keys(),...recent.keys()])){
      const former=prior.get(id),current=recent.get(id);
      const flatten=(p:NonNullable<typeof former>)=>[{key:'heading',label:'Título da secção',text:p.title},...units(p.body)];
      add(id,current?.title??former!.title,changes(former?flatten(former):[],current?flatten(current):[]));
    }
  }
  return result;
}
