// Local session data. Do not recover legacy private message text in the real app.
import { store } from './store';

const DEMO = !import.meta.env.VITE_API;
const CHAT_KEY = 'largo:rascunhos';
type StorageSource = () => Pick<Storage,'getItem'|'removeItem'>;
export function readLegacyChatDrafts(demo:boolean, source:StorageSource=()=>localStorage):Record<string,string> {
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
const posts=new Map<string,PostDraft>();
export const postDraft={read:(user:string):PostDraft=>posts.get(user)??{text:''},write:(epoch:number,user:string,x:PostDraft)=>{
  if(epoch!==generation)return;
  if(x.text||x.options?.some(Boolean)||x.parts?.some(Boolean))posts.set(user,x);else posts.delete(user);
}};
export function saveMessageDraft(epoch:number,key:string,text:string){
  if(epoch!==generation)return;
  if((messageDrafts.get()[key]??'')===(text.trim()?text:''))return;
  messageDrafts.set(({[key]:_,...rest})=>text.trim()?{...rest,[key]:text}:rest);
  try{if(DEMO)localStorage.setItem(CHAT_KEY,JSON.stringify(Object.fromEntries(Object.entries(messageDrafts.get()).filter(([k])=>!k.startsWith('secreta:')))));}catch{/* only while open */}
}
export function unlockForSession(epoch:number){
  if(epoch!==generation)return false;
  unlocked.set(Date.now()+5*60_000);return true;
}
export function clearDraftSession(demo=DEMO){
  generation++; posts.clear();messageDrafts.set(readLegacyChatDrafts(demo));unlocked.set(0);
}
