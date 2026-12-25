import type {Post,Reaction} from '../../core/types';
import {rpc,type Out} from './backend';
import {q,queryClient,touch,mapPosts} from './queries';
import {toast} from '../ui/toast';
import {OptimisticLane} from './optimistic';
const patch=(id:string,fn:(p:Post)=>Partial<Post>)=>mapPosts(p=>p.id===id?{...p,...fn(p)}:p);
const lanes=new Map<string,OptimisticLane<Reaction|boolean|undefined>>();
const actor=()=>queryClient.getQueryData<Out<'getMe'>>(q('getMe').queryKey)?.id;
function optimistic(p:Post,kind:'react'|'save',initial:Reaction|boolean|undefined,next:Reaction|boolean|undefined,send:()=>Promise<unknown>,apply:(v:Reaction|boolean|undefined)=>void,confirmed?:()=>void){
  const owner=actor(),id=JSON.stringify([owner,kind,p.id]);let lane=lanes.get(id);if(!lane){lane=new OptimisticLane(initial);lanes.set(id,lane);}
  const current=()=>actor()===owner;
  void lane.enqueue(next,()=>current()?send():Promise.reject(new Error('A conta ativa mudou.')),(v)=>{if(current())apply(v);},(e)=>{if(current())toast((e as Error).message);},(ok,latest)=>{if(latest){lanes.delete(id);if(current()){touch('posts');if(ok)confirmed?.();}}});
}
export function reactTo(p: Post, kind?: Reaction) {
  optimistic(p,'react',p.mine,kind,()=>rpc('react',{id:p.id,...(kind&&{kind})}),v=>patch(p.id,o=>{const k=v as Reaction|undefined,counts={...o.counts};if(o.mine)counts[o.mine]=Math.max(0,(counts[o.mine]??1)-1);if(k)counts[k]=(counts[k]??0)+1;return {mine:k,counts:o.likes===null?{}:counts,likes:o.likes===null?null:Math.max(0,o.likes+Number(!!k)-Number(!!o.mine))};}));
}
export function keepPost(p: Post, on: boolean, box?: string, notify=true) {
  optimistic(p,'save',p.saved,on,()=>rpc('save',{id:p.id,on,...(box&&{box})}),v=>patch(p.id,()=>({saved:!!v})),()=>{if(!box&&notify){const owner=actor();toast(on?'Guardado.':'Já não está nos guardados.',{action:{label:'Anular',run:()=>{if(actor()===owner)void rpc('getPost',{id:p.id}).then(latest=>{if(latest.saved===on)keepPost(latest,!on,undefined,false);},e=>toast((e as Error).message));}}});}});
}

