// Controlo limitado à recomendação de hashtags: não elimina publicações nem impede pesquisa direta.
import { audit, changed, isStaff, ban, need, read, write, type Ctx } from './ctx';
import { Fault, id, int, none, obj, text } from './schema';
import { named } from './assuntos';
import { DAY, fold, hashtags, newId } from './text';
export interface TrendMeasure { id:string; tag:string; caseId:string; by:string; at:number; until:number; why:string; restoredBy?:string; restoredAt?:number; restoreReason?:string }
export const trendPaused=(x:Ctx,tag:string)=>x.db.trendMeasures.by('tag',tag).some(r=>!r.restoredAt&&r.until>x.now);
const team=(x:Ctx)=>{if(!isStaff(x))ban('Só a equipa consulta esta área.');};
const boss=(x:Ctx)=>{if(x.db.users.get(x.me)?.role!=='admin')ban('Só a administração altera recomendações.');};
const refresh=(x:Ctx)=>changed(x,x.db.users.all().map(u=>u.id),'posts','mod');
export const adminTrendOps={
 getAdminTrends:read('mod',none,x=>{team(x);const map=new Map<string,{n:number;people:Set<string>}>();for(const p of x.db.posts.all())if(p.status==='publicado'&&!p.repost&&!p.group&&p.audience==='publico'&&p.at<=x.now&&p.at>x.now-3*DAY){for(const tag of [...hashtags(p.text),...named(p.text).map(n=>n.key)]){const old=map.get(tag)??{n:0,people:new Set<string>()};old.n++;old.people.add(p.author);map.set(tag,old);}}return {trends:[...map].map(([tag,r])=>({tag,posts:r.n,people:r.people.size,paused:trendPaused(x,tag)})).sort((a,b)=>b.people-a.people||b.posts-a.posts).slice(0,100),measures:x.db.trendMeasures.all().sort((a,b)=>b.at-a.at).slice(0,200)};}),
 setAdminTrend:write('mod',obj({tag:text(40,2),caseId:id,days:int(1,30),why:text(500,10)}),(x,i)=>{boss(x);const tag=fold(i.tag.replace(/^#/,''));if(!/^[\p{L}\p{N}_]{2,40}$/u.test(tag))throw new Fault('Etiqueta inválida.');if(trendPaused(x,tag))throw new Fault('Esta tendência já está suspensa.','conflito');const r=need(x.db.reports.get(i.caseId),'Indica uma denúncia válida.');if(r.state!=='fechada'||r.decision==='nada'||r.owner===x.me||r.by===x.me||r.what!=='publicacao')ban('Requer denúncia de publicação decidida e sem conflito de interesses.');const p=x.db.posts.get(r.target);if(!p||p.group||p.audience!=='publico'||!hashtags(p.text).includes(tag))ban('A denúncia tem de estar ligada a essa hashtag pública.');const m=x.db.trendMeasures.put({id:newId('tr'),tag,caseId:r.id,by:x.me,at:x.now,until:x.now+i.days*DAY,why:i.why});audit(x,`Tendência #${tag} retirada da recomendação até ${new Date(m.until).toISOString()}: ${i.why}`,m.id);refresh(x);return {id:m.id};}),
 restoreAdminTrend:write('mod',obj({id,why:text(500,5)}),(x,i)=>{boss(x);const r=need(x.db.trendMeasures.get(i.id));if(r.restoredAt||r.until<=x.now)throw new Fault('A medida já terminou.','conflito');x.db.trendMeasures.patch(r.id,{restoredAt:x.now,restoredBy:x.me,restoreReason:i.why});audit(x,`Tendência #${r.tag} restaurada: ${i.why}`,r.id);refresh(x);}),
};
