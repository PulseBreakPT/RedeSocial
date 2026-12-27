// Parâmetros operacionais versionados. Limites só podem restringir a configuração do servidor.
import { audit, ban, changed, isStaff, read, write, type Ctx } from './ctx';
import { Fault, id, int, none, obj, opt, text } from './schema';
import { FEED_STUDY_ENABLED } from './ordering';
import { HOUR, newId } from './text';
export interface AdminConfigVersion {id:string;version:number;normalHours:number;highHours:number;criticalHours:number;uploadMB:number;reason:string;by:string;at:number}
const DEFAULT={normalHours:24,highHours:6,criticalHours:1,uploadMB:0};
export const configVersion=(x:Ctx)=>x.db.adminConfig.all().sort((a,b)=>b.version-a.version)[0];
export const adminConfig=(x:Ctx)=>configVersion(x)??{...DEFAULT,version:0};
export const deadlineFor=(x:Ctx,weight:number)=>{const c=adminConfig(x);return (weight>=80?c.criticalHours:weight>=40?c.highHours:c.normalHours)*HOUR;};
export const effectiveUpload=(x:Ctx,max:number)=>{const {uploadMB}=adminConfig(x);return uploadMB?Math.min(max,uploadMB*1024*1024):max;};
const boss=(x:Ctx)=>{if(x.db.users.get(x.me)?.role!=='admin')ban('Só a administração altera parâmetros.');};
function save(x:Ctx,expected:number,values:typeof DEFAULT,why:string){boss(x);const prev=adminConfig(x);if(expected!==prev.version)throw new Fault('Configuração alterada por outra pessoa. Atualiza antes de guardar.','conflito');if(values.criticalHours>values.highHours||values.highHours>values.normalHours)throw new Fault('Os casos críticos devem ter o prazo mais curto.');if(Object.keys(DEFAULT).every(k=>prev[k as keyof typeof DEFAULT]===values[k as keyof typeof DEFAULT]))return {version:prev.version};const v={id:newId('cfg'),version:prev.version+1,...values,reason:why,by:x.me,at:x.now};x.db.adminConfig.put(v);audit(x,`Parâmetros operacionais v${prev.version} → v${v.version}: ${why}`,v.id);changed(x,x.db.users.all().map(u=>u.id),'mod','me');return {version:v.version};}
export const adminConfigOps={
 getAdminConfig:read('mod',none,x=>{if(!isStaff(x))ban('Acesso reservado à equipa.');return {studyActive:FEED_STUDY_ENABLED,study:FEED_STUDY_ENABLED?x.db.feedStudy.all().filter(s=>s.participants>=10):[],current:adminConfig(x),history:x.db.adminConfig.all().sort((a,b)=>b.version-a.version).slice(0,30)};}),
 saveAdminConfig:write('mod',obj({version:int(0,1e9),normalHours:int(1,168),highHours:int(1,48),criticalHours:int(1,24),uploadMB:int(0,100),reason:text(500,10)}),(x,i)=>save(x,i.version,{normalHours:i.normalHours,highHours:i.highHours,criticalHours:i.criticalHours,uploadMB:i.uploadMB},i.reason)),
 restoreAdminConfig:write('mod',obj({version:int(0,1e9),previous:opt(id),reason:text(500,10)}),(x,i)=>{boss(x);const old=i.previous?x.db.adminConfig.get(i.previous):DEFAULT;if(!old)throw new Fault('Versão não encontrada.');return save(x,i.version,{normalHours:old.normalHours,highHours:old.highHours,criticalHours:old.criticalHours,uploadMB:old.uploadMB},i.reason);}),
};
