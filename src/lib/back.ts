import {sessionState} from './workspaceStorage';
/** A demonstração fictícia mantém a posição detalhada; na aplicação real
 * apenas a altura aproximada do Início, sem endereço, texto, ID ou cursor. */
export type Spot = { at: string; y: number; post?: string | undefined; top?: number; since?: string | undefined };
export const SPOT = 'largo:sitio', HOME_SPOT = 'largo:sitio-inicio-v2', here = () => location.pathname + location.search + (history.state?.key ?? '');
const DEMO=!import.meta.env.VITE_API, TTL=15*60_000;
type StorageSource=()=>Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const homeKey=()=>location.pathname===import.meta.env.BASE_URL&&!location.search&&!location.hash&&typeof history.state?.key==='string'&&/^[a-z0-9]{1,32}$/i.test(history.state.key)?history.state.key as string:undefined;
const validY=(y:unknown):y is number=>typeof y==='number'&&Number.isFinite(y)&&y>=0&&y<=10_000_000;
export const back: { to?: Spot | undefined } = {};
export function readSpot(demo=DEMO, source:StorageSource=()=>(import.meta.env.VITE_REVIEW_PREFIX==='1'?sessionState():sessionStorage), now=Date.now()):Spot|undefined {
  try {
    const s=source(), nav=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined;
    if(demo){
      const kept=JSON.parse(s.getItem(SPOT)??'null') as Spot|null;
      return kept?.at===here()&&nav&&nav.type!=='navigate'&&validY(kept.y)?kept:undefined;
    }
    // Legado contém caminhos, pesquisas e IDs. Nunca recuperá-lo na beta real.
    s.removeItem(SPOT);
    const key=homeKey();
    if(!key||!nav||nav.type==='navigate'){s.removeItem(HOME_SPOT);return;}
    const raw=s.getItem(HOME_SPOT);
    s.removeItem(HOME_SPOT); // consumir uma vez, também se estiver inválido
    const kept=JSON.parse(raw??'null') as {key?:unknown;y?:unknown;at?:unknown}|null;
    if(kept&&kept.key===key&&validY(kept.y)&&typeof kept.at==='number'&&kept.at<=now&&now-kept.at<=TTL)
      return {at:here(),y:kept.y};
  }catch{/* abre no topo */}
}
export function keepHomeScroll(y:number, source:StorageSource=()=>(import.meta.env.VITE_REVIEW_PREFIX==='1'?sessionState():sessionStorage), now=Date.now()){
  try{
    const s=source(),key=homeKey();s.removeItem(SPOT);
    if(!key||!validY(y)){s.removeItem(HOME_SPOT);return;}
    s.setItem(HOME_SPOT,JSON.stringify({key,y:Math.round(y/80)*80,at:now}));
  }catch{/* abre no topo */}
}
export function clearScrollSpot(source:StorageSource=()=>(import.meta.env.VITE_REVIEW_PREFIX==='1'?sessionState():sessionStorage)){
  back.to=undefined;
  try{const s=source();s.removeItem(SPOT);s.removeItem(HOME_SPOT);}catch{/* indisponível */}
}
back.to=readSpot();
