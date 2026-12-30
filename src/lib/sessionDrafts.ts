import {localState} from './workspaceStorage';
// Local session data. Do not recover legacy private message text in the real app.
import { store } from './store';
import type { Audience } from '../../core/types';

const DEMO = !import.meta.env.VITE_API;
const CHAT_KEY = 'largo:rascunhos';
const AUDIENCE_KEY = 'largo:quem';
export function clearLegacyAudience(demo:boolean, source:()=>Pick<Storage,'removeItem'>=()=>(import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage)){
  try{if(!demo)source().removeItem(AUDIENCE_KEY);}catch{/* armazenamento indisponível */}
}
clearLegacyAudience(DEMO);
type StorageSource = () => Pick<Storage,'getItem'|'removeItem'>;
export function readLegacyChatDrafts(demo:boolean, source:StorageSource=()=>(import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage)):Record<string,string> {
  try {
    const s=source();
    if(!demo){s.removeItem(CHAT_KEY);return {};}
    const raw:unknown=JSON.parse(s.getItem(CHAT_KEY)??'{}');
    if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};
    return Object.fromEntries(Object.entries(raw).filter(([k,v])=>!k.startsWith('secreta:')&&typeof v==='string'));
  } catch { return {}; }
}

export interface PostDraft { text:string; options?:string[]; parts?:string[] }
let generation=0;
export const sessionDraftEpoch=()=>generation;
export const messageDrafts=store<Record<string,string>>(readLegacyChatDrafts(DEMO));
export const unlocked=store(0);
// Texto de comentários por conta, publicação e alvo, apenas na sessão.
// A identidade do objeto distingue uma edição nova de um envio anterior.
export const commentDrafts=store<ReadonlyMap<string,{text:string}>>(new Map());
export function saveCommentDraft(epoch:number,key:string,text:string){
  if(epoch!==generation)return;
  commentDrafts.set(old=>{const next=new Map(old);if(text)next.set(key,{text});else next.delete(key);return next;});
}
export function clearCommentDraft(epoch:number,key:string,expected:{text:string}|undefined){
  if(epoch!==generation||commentDrafts.get().get(key)!==expected)return false;
  if(expected)saveCommentDraft(epoch,key,'');
  return true;
}

const posts=new Map<string,PostDraft>(), audiences=new Map<string,Audience>();
// Uma audiência pública tem de ser escolhida nesta publicação real. A demo
// fictícia mantém a possibilidade de abrir com a audiência pública.
export function nextPostAudience(user:string,privateAccount:boolean,demo=DEMO):Audience {
  const prior=audiences.get(user);
  if(privateAccount||!demo)return prior==='eu'||prior==='proximos'?prior:'amigos';
  return prior??'publico';
}
export function rememberPostAudience(epoch:number,user:string,audience:Audience){
  if(epoch===generation)audiences.set(user,audience);
}
export const postDraft={read:(user:string):PostDraft=>posts.get(user)??{text:''},write:(epoch:number,user:string,x:PostDraft)=>{
  if(epoch!==generation)return;
  if(x.text||x.options?.some(Boolean)||x.parts?.some(Boolean))posts.set(user,x);else posts.delete(user);
}};
export function saveMessageDraft(epoch:number,key:string,text:string){
  if(epoch!==generation)return;
  if((messageDrafts.get()[key]??'')===(text.trim()?text:''))return;
  messageDrafts.set(({[key]:_,...rest})=>text.trim()?{...rest,[key]:text}:rest);
  try{if(DEMO)(import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage).setItem(CHAT_KEY,JSON.stringify(Object.fromEntries(Object.entries(messageDrafts.get()).filter(([k])=>!k.startsWith('secreta:')))));}catch{/* only while open */}
}
export function unlockForSession(epoch:number){
  if(epoch!==generation)return false;
  unlocked.set(Date.now()+5*60_000);return true;
}
export function clearDraftSession(demo=DEMO){
  generation++; posts.clear();audiences.clear();commentDrafts.set(new Map());clearLegacyAudience(demo);messageDrafts.set(readLegacyChatDrafts(demo));unlocked.set(0);
}
