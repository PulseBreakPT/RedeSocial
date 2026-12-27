import type { LinkCard } from '../core/types';

// A pré-visualização é opcional: quando o orçamento está esgotado, publica-se
// a ligação sem cartão rico. Nunca se acumula uma fila de trabalho externo.
export function boundedPreview(load:(link:string)=>Promise<LinkCard|undefined>, now=Date.now, maximum=8, capacity=2000) {
  const running=new Map<string,Promise<LinkCard|undefined>>();
  const cache=new Map<string,{value:LinkCard|undefined;until:number}>();
  return (link:string):Promise<LinkCard|undefined>=>{
    // Limita também a dimensão das chaves do cache e do destino enviado.
    if(link.length>2048)return Promise.resolve(undefined);
    const old=cache.get(link);
    if(old&&old.until>now())return Promise.resolve(old.value);
    cache.delete(link);
    const existing=running.get(link);
    if(existing)return existing;
    if(running.size>=maximum)return Promise.resolve(undefined);
    // Regista a reserva antes de iniciar DNS/rede ou qualquer outro await.
    const job=Promise.resolve().then(()=>load(link)).catch(()=>undefined).then(value=>{
      while(cache.size>=capacity){const first=cache.keys().next();if(first.done)break;cache.delete(first.value);}
      if(capacity>0)cache.set(link,{value,until:now()+(value?10*60_000:60_000)});
      return value;
    }).finally(()=>running.delete(link));
    running.set(link,job);
    return job;
  };
}
