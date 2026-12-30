import { LOCALITY_SHARDS } from './localidades-load';
export interface Locality { id:string; name:string; municipality:string; region:string; lat:number; lng:number; priority:number }
const fold = (s:string) => s.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-PT').replace(/[^a-z0-9]+/g,' ').trim();
const cache = new Map<string,Promise<Locality[]>>();
const shards = LOCALITY_SHARDS as Record<string, Array<() => Promise<{default:(string|number)[][]}>>>;
function load(letter:string) {
  const hit=cache.get(letter); if(hit) return hit;
  const promise=Promise.all((shards[letter]??[]).map(f=>f())).then(parts=>parts.flatMap(({default:rows})=>rows.map(r=>({id:String(r[0]),name:String(r[1]),municipality:String(r[2]),region:String(r[3]),lat:Number(r[4]),lng:Number(r[5]),priority:Number(r[6])}))));
  cache.set(letter,promise); void promise.catch(()=>cache.delete(letter)); return promise;
}
export async function searchLocalities(query:string):Promise<Locality[]> {
  const q=fold(query); if(!q) return [];
  const rows=await load(q[0]!);
  return rows.map(p=>({p,n:fold(p.name)})).filter(({n})=>n.startsWith(q)).sort((a,b)=>Number(b.n===q)-Number(a.n===q)||b.p.priority-a.p.priority||a.n.length-b.n.length||a.n.localeCompare(b.n,'pt')).slice(0,12).map(({p})=>p);
}
export async function localityById(id:string) { if(!/^[a-z0-9]:[gsc]\d+$/.test(id))return; return (await load(id[0]!)).find(p=>p.id===id); }
export async function lookupWeatherCity(label:string): Promise<{name:string;lat:number;lng:number}|undefined> {
  const q=fold(label); if(!q)return;
  const p=(await load(q[0]!)).find(p=>fold(p.name)===q);
  return p && {name:p.name,lat:p.lat,lng:p.lng};
}
