import {UserRound,Settings,UsersRound,LifeBuoy,ShieldCheck,UserRoundPlus,LogOut} from 'lucide-react';
import type {Me} from '../../core/types';
import type {AuthOut} from '../api/backend';
import type {Items} from '../ui/Menu';
import {auth} from '../api/backend';
import {toast} from '../ui/toast';
import {authQuery,queryClient} from '../api/queries';
import {ask} from '../ui/ask';
import {postDraft,messageDrafts,sessionDraftEpoch} from './sessionDrafts';
import {t} from './i18n';

// Só sinais efémeros; não guardar texto, anexos nem dados novos entre sessões.
let epoch=sessionDraftEpoch(),revision=0,confirming:{generation:number}|undefined;
const active=new Map<symbol,string>();
const identities=new WeakMap<object,number>();
let next=0;
function resetEpoch(){const now=sessionDraftEpoch();if(epoch!==now){active.clear();epoch=now;revision++;}}
export function markDraftActivity(generation:number,token:symbol,owner:string,dirty:boolean){
 resetEpoch();if(generation!==epoch)return;
 if(dirty){active.set(token,owner);revision++;}else if(active.delete(token))revision++;
}
function identity(value:object){const old=identities.get(value);if(old!==undefined)return old;const id=++next;identities.set(value,id);return id;}
function snapshot(owner:string){
 resetEpoch();const post=postDraft.read(owner),hasPost=!!(post.text.trim()||post.options?.some(o=>o.trim())||post.parts?.some(p=>p.trim())),messages=messageDrafts.get();
 const hasMessage=Object.entries(messages).some(([key,text])=>(key.startsWith(`${owner}:`)||key.startsWith(`secreta:${owner}:`))&&!!text.trim());
 const hasActive=[...active.values()].includes(owner);
 return {dirty:hasPost||hasMessage||hasActive,version:`${hasPost?identity(post):0}:${hasMessage?identity(messages):0}:${revision}`};
}
/** Só para trocas voluntárias iniciadas no menu; nunca impede uma sessão expirada ou revogada. */
export async function confirmAccountChange(owner:string,change:()=>unknown|Promise<unknown>){
 resetEpoch();const generation=epoch,valid=()=>generation===sessionDraftEpoch()&&queryClient.getQueryData(authQuery.queryKey)?.me===owner;
 if(confirming?.generation===generation||!valid())return;const ticket={generation};confirming=ticket;
 try{
   while(valid()){
     const before=snapshot(owner);if(!before.dirty)break;
     if(!await ask({title:t('Mudar de conta?'),text:t('Há texto ou alterações por guardar nesta sessão. Se mudares de conta, podes perder o que ainda não guardaste.'),yes:t('Mudar de conta'),no:t('Continuar nesta conta'),bad:true}))return;
     if(!valid())return;if(before.version===snapshot(owner).version)break;
   }
   if(valid())await change();
 }catch{/* a operação normal mostra o erro; nunca apagar o rascunho por antecipação */}finally{if(confirming===ticket)confirming=undefined;}
}

/** Mesma operação e sequência da mutação de conta anterior, apenas fora do arranque. */
export function switchSavedAccount(owner:string,user:string){return confirmAccountChange(owner,async()=>{
 try{await auth('switchTo',{user});void queryClient.invalidateQueries({queryKey:['auth']});void queryClient.invalidateQueries({queryKey:['seguranca']});location.assign(import.meta.env.BASE_URL);}catch(e){toast((e as Error).message);}
});}

/** Os itens da conta só se constroem quando se abre o menu. */
export function accountMenuItems(me:Me,accounts:AuthOut<'state'>['accounts'],navigate:(to:string)=>unknown,onSignOut:()=>void):Items{return [
 {label:me.name,note:`@${me.handle}`,icon:UserRound,to:`/perfil/${me.handle}`},{label:t('Definições'),icon:Settings,to:'/definicoes'},
 ...accounts.filter(a=>!a.current).map(a=>({label:a.name,note:t('Mudar para @{handle}',{handle:a.handle}),icon:UsersRound,run:()=>void switchSavedAccount(me.id,a.id)})),
 {label:t('Ajuda'),icon:LifeBuoy,to:'/ajuda'},{label:t('Termos e privacidade'),icon:ShieldCheck,to:'/privacidade'},
 {label:t('Juntar outra conta'),icon:UserRoundPlus,run:()=>void confirmAccountChange(me.id,()=>navigate('/entrar?outra=1'))},{label:t('Sair'),icon:LogOut,run:onSignOut},
];}
