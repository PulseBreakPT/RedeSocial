// Parâmetros operacionais versionados. Limites só podem restringir a configuração do servidor. O que a administração muda está em `adminParametros.ts`.
import type { Ctx } from './ctx';
import { HOUR } from './text';
export interface AdminConfigVersion {id:string;version:number;normalHours:number;highHours:number;criticalHours:number;uploadMB:number;reason:string;by:string;at:number}
export const DEFAULT={normalHours:24,highHours:6,criticalHours:1,uploadMB:0};
export const configVersion=(x:Ctx)=>x.db.adminConfig.all().sort((a,b)=>b.version-a.version)[0];
export const adminConfig=(x:Ctx)=>configVersion(x)??{...DEFAULT,version:0};
export const deadlineFor=(x:Ctx,weight:number)=>{const c=adminConfig(x);return (weight>=80?c.criticalHours:weight>=40?c.highHours:c.normalHours)*HOUR;};
export const effectiveUpload=(x:Ctx,max:number)=>{const {uploadMB}=adminConfig(x);return uploadMB?Math.min(max,uploadMB*1024*1024):max;};
