import type { Post, Reaction } from '../../core/types';
import { Fault } from '../../core/schema';
import { sessionDraftEpoch } from '../lib/sessionDrafts';
import { toast } from '../ui/toast';
import { rpc } from './backend';
import { mapPosts, touch, type Failure } from './queries';

// Só em memória, uma escrita por publicação; a última intenção espera a anterior.
type Intent={epoch:number;confirmed:Reaction|undefined;wanted:Reaction|undefined};
const pending=new Map<string,Intent>();
function paint(id:string,kind?:Reaction){
  mapPosts(o=>{
    if(o.id!==id||o.mine===kind)return o;
    const counts={...o.counts};
    if(o.mine)counts[o.mine]=Math.max(0,(counts[o.mine]??1)-1);
    if(kind)counts[kind]=(counts[kind]??0)+1;
    return {...o,mine:kind,counts,likes:o.likes===null?null:Math.max(0,o.likes+Number(!!kind)-Number(!!o.mine))};
  });
}
async function flush(id:string,entry:Intent){
  const active=()=>entry.epoch===sessionDraftEpoch()&&pending.get(id)===entry;
  try{
    while(active()){
      const kind=entry.wanted;
      try{await rpc('react',{id,...(kind&&{kind})});if(!active())return;entry.confirmed=kind;}
      catch(error){
        if(!active())return;
        // Só uma recusa explícita permite avançar outra intenção já escolhida.
        // Rede, timeout/proxy e erros genéricos podem ter resultado incerto.
        const denied=error instanceof Fault&&error.code==='proibido'&&!(error as Failure).offline;
        if(!denied||entry.wanted===kind){paint(id,entry.confirmed);toast(denied&&error.message?error.message:'Não foi possível confirmar a reação. Tenta novamente.');break;}
      }
      if(entry.wanted===kind)break;
    }
  }finally{
    if(pending.get(id)===entry){pending.delete(id);if(entry.epoch===sessionDraftEpoch())touch('posts');}
  }
}
export function reactTo(p:Post,kind?:Reaction){
  const epoch=sessionDraftEpoch(),entry=pending.get(p.id);
  paint(p.id,kind);
  if(entry?.epoch===epoch){entry.wanted=kind;return;}
  const next={epoch,confirmed:p.mine,wanted:kind};pending.set(p.id,next);void flush(p.id,next);
}
