// @vitest-environment node
import {mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {expect,it,vi} from 'vitest';
import {start} from './app';
import {config} from './config';
it('o ciclo real do servidor, só com base descartável e SMTP simulado, conserva o alerta ao reiniciar',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'child-alert-synthetic-')),web=join(dir,'web');mkdirSync(web);writeFileSync(join(web,'index.html'),'sintético');
 const smtp='smtps://'+encodeURIComponent('geral@lusorae.pt')+':synthetic-pass@smtp.hostinger.com:465';
 const cfg={...config,production:true,url:'https://lusorae.pt',dir:join(dir,'state'),media:join(dir,'media'),web,database:undefined,mediaInDb:false,backupDir:undefined,backupKey:undefined,port:0,bindHost:'127.0.0.1',trustProxy:true,trustedProxyIPs:['127.0.0.1'],extraOrigins:[],limits:true,allowFirstAdmin:false,admin:undefined,smtp,childSafetyAlerts:true,twilio:undefined,google:undefined,apple:undefined,ai:undefined,otpKey:'ab'.repeat(32),totpKey:'cd'.repeat(32)};
 const deliver=vi.fn(async()=>{});let app:Awaited<ReturnType<typeof start>>|undefined;
 vi.useFakeTimers({toFake:['setInterval','clearInterval']});
 try{
   app=await start(cfg,{deliver,weather:async()=>undefined});
   app.db.reports.put({id:'synthetic-report',by:'fora',reason:'menores',owner:'synthetic-owner',at:Date.now(),state:'aberta',weight:100,what:'publicacao',target:'synthetic-content',proof:'texto totalmente fictício',note:'exercício sem conteúdo pessoal'});await app.settle();
   await vi.advanceTimersByTimeAsync(15_000);for(let i=0;i<100&&!deliver.mock.calls.length;i++)await new Promise(r=>setTimeout(r,10));expect(deliver).toHaveBeenCalledOnce();await app.stop();app=undefined;
   app=await start(cfg,{deliver,weather:async()=>undefined});await vi.advanceTimersByTimeAsync(15_000);expect(deliver).toHaveBeenCalledOnce();
 }finally{await app?.stop();vi.useRealTimers();rmSync(dir,{recursive:true,force:true});}
},10_000);
