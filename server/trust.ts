import { createHash } from 'node:crypto';
import type { Ctx } from '../core/ctx';
import type { Vault } from '../core/auth';
import { Fault } from '../core/schema';
import { eraseUser } from '../core/people';
import { DAY } from '../core/text';

import {readFile} from 'node:fs/promises';
import {join} from 'node:path';

// Índice local separado por prefixo. Nenhum dado sai do servidor.
export async function checkExposure(value:string, directory:string) {
  // O verificador de palavras-passe usa NFKC; uma variante Unicode equivalente
  // não pode escapar à lista local só por ter representação diferente.
  for(const candidate of new Set([value,value.normalize('NFKC')])){
    const digest=createHash('sha1').update(candidate,'utf8').digest('hex').toUpperCase();
    let hit=false;
    try {
      const rows=(await readFile(join(directory,digest.slice(0,5)+'.txt'),'utf8')).trim().split(/\r?\n/);
      if(rows.some(line=>!(/^[A-F0-9]{35}:\d+$/i.test(line)))) throw new Error();
      hit=rows.some(line=>line.slice(0,35).toUpperCase()===digest.slice(5) && Number(line.slice(36))>0);
    } catch {throw new Fault('Não foi possível verificar a segurança da palavra-passe. Volta a tentar.');}
    if(hit)throw new Fault('Esta palavra-passe já apareceu numa fuga de dados. Escolhe outra.');
  }
}
export function annualReport(x:Ctx) {
  const year=new Date(x.now).getUTCFullYear()-1;
  const rows=x.db.reports.all().filter(r=>new Date(r.at).getUTCFullYear()===year);
  const closed=x.db.reports.all().filter(r=>r.closed && new Date(r.closed).getUTCFullYear()===year);
  return {ano:year,denuncias:rows.length,decisoes:closed.length,remocoes:closed.filter(r=>r.decision==='remover').length,
    recursos:x.db.appeals.all().filter(a=>new Date(a.at).getUTCFullYear()===year).length};
}

// A expiração automática não deve impedir resposta ou recurso através da conta.
export function hasUnresolvedAccountCase(x:Ctx,user:string){
 const d=x.db;
 return d.reports.by('owner',user).some(r=>r.state==='aberta')||d.reports.by('by',user).some(r=>r.state==='aberta')||d.appeals.by('user',user).some(a=>a.state==='aberto')||d.opsRecords.by('owner',user).some(r=>(r.kind==='privacidade'||r.kind==='support')&&!['resolvido','arquivado'].includes(r.state));
}
export async function inactiveAccounts(x:Ctx,vault:Vault,send:(to:string,subject:string,body:string)=>Promise<void>) {
  for(const u of x.db.users.all()) {
    if(u.role!=='pessoa'||u.memorial||u.demo||u.status!=='ativa'||x.env.online(u.id)) continue;
    const c=vault.creds.get(u.id);
    if(!c?.emailOk||!c.email)continue;
    const last=Math.max(u.at,u.seen,...vault.sessions.by('user',u.id).map(s=>s.seen));
    if(last>x.now-730*DAY || last>(u.inactiveWarning??Infinity)){
      if(u.inactiveWarning)x.db.users.patch(u.id,{inactiveWarning:undefined});
      continue;
    }
    if(!u.inactiveWarning) {
      try {
        await send(c.email,'Conta inativa no Lusorae','Entra no Lusorae nos próximos 180 dias para manteres a conta. Depois desse prazo, a conta poderá ser apagada, salvo se existir um processo por concluir ou outra condição de proteção aplicável.');
        if(x.db.users.get(u.id)===u)x.db.users.patch(u.id,{inactiveWarning:x.now});
      } catch { /* Sem aviso enviado, nunca arranca o prazo. */ }
    } else if(u.inactiveWarning<=x.now-180*DAY && x.env.closeAccount && !hasUnresolvedAccountCase(x,u.id)) {
      if(x.db.users.get(u.id)!==u || x.env.online(u.id))continue;
      eraseUser(x,u.id);
      x.env.closeAccount(u.id);
    }
  }
}
