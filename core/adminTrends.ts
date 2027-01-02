// Controlo limitado à recomendação de hashtags: não elimina publicações nem impede pesquisa direta. O que a equipa faz com isto está em `adminTendencias.ts`.
import type { Ctx } from './ctx';
export interface TrendMeasure { id:string; tag:string; caseId:string; by:string; at:number; until:number; why:string; restoredBy?:string; restoredAt?:number; restoreReason?:string }
export const trendPaused=(x:Ctx,tag:string)=>x.db.trendMeasures.by('tag',tag).some(r=>!r.restoredAt&&r.until>x.now);
