// @vitest-environment node
import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../public/sw.js',import.meta.url),'utf8');
function install(){
 const scope='https://pulsebreakpt.github.io/RedeSocial/', handlers:Record<string,(e:any)=>unknown>={}, keys=['largo-1','Cais-v5','largo-static:/RedeSocial/:1','largo-static:/IANAL/:1'], deleted:string[]=[], oldDeleted:string[]=[], stored=new Map<string,Response>(), navigated:string[]=[], added:string[]=[], shown:unknown[]=[], dismissed:string[]=[];
 const cache={put:async(k:string,r:Response)=>{stored.set(k,r);},match:async(k:string)=>stored.get(k),keys:async()=>[],delete:async(r:{url:string})=>oldDeleted.push(r.url),add:async(f:string)=>added.push(f)};
 const old={...cache,keys:async()=>[{url:scope+'assets/old.js'},{url:'https://pulsebreakpt.github.io/WoobzY/assets/app.js'}]};
 runInNewContext(source,{URL,Response,location:{origin:'https://pulsebreakpt.github.io'},self:{registration:{scope,showNotification:async(title:string,options:unknown)=>{shown.push({title,options});},getNotifications:async()=>[{tag:'old-chat',close:()=>dismissed.push('old-chat')},{tag:'lusorae-activity',close:()=>dismissed.push('lusorae-activity')}]},clients:{claim:async()=>{},matchAll:async()=>[],openWindow:async(u:string)=>navigated.push(u)},skipWaiting:async()=>{},addEventListener:(name:string,fn:(e:any)=>unknown)=>handlers[name]=fn},caches:{keys:async()=>keys,delete:async(k:string)=>deleted.push(k),open:async(k:string)=>k==='largo-1'?old:cache},fetch:async(input:string|{url:string})=>(typeof input==='string'?input:input.url).endsWith('ficheiros.json')?new Response(JSON.stringify(['assets/app.js','assets/.env','../WoobzY/private','assets/s.js.map'])):new Response('<html/>',{headers:{'content-type':'text/html','content-security-policy':"default-src 'self'"}})});
 const dispatch=async(name:string,event:Record<string,unknown>={})=>{let waiting:Promise<unknown>=Promise.resolve();handlers[name]?.({...event,waitUntil:(p:Promise<unknown>)=>waiting=p});await waiting;};
 return {dispatch,deleted,oldDeleted,stored,added,navigated,shown,dismissed};
}
describe('PWA isolada entre projetos',()=>{
 it('não apaga caches de outras aplicações, não guarda HTML e mantém CSP original na rede',async()=>{const f=install();await f.dispatch('install');await f.dispatch('activate');expect(f.deleted).toEqual(['largo-static:/RedeSocial/:1']);expect(f.oldDeleted).toEqual(['https://pulsebreakpt.github.io/RedeSocial/assets/old.js']);expect(f.added).toEqual(['/RedeSocial/assets/app.js']);expect(f.stored.has('/RedeSocial/')).toBe(false);expect(f.dismissed).toEqual(['old-chat','lusorae-activity']);let result:Promise<Response>|undefined;await f.dispatch('fetch',{request:{url:'https://pulsebreakpt.github.io/RedeSocial/entrar',method:'GET',mode:'navigate'},respondWith:(p:Promise<Response>)=>{result=p;}});expect((await result)?.headers.get('content-security-policy')).toBe("default-src 'self'");expect(f.stored.has('/RedeSocial/')).toBe(false);});
 it('não segue uma notificação para fora da aplicação',async()=>{const f=install();await f.dispatch('notificationclick',{notification:{data:'https://evil.example',close:()=>{}}});expect(f.navigated).toEqual(['https://pulsebreakpt.github.io/RedeSocial/']);});
 it('não expõe conteúdo, identidade ou destino de uma conta antiga mesmo com notificações em espera',async()=>{
   const f=install();await f.dispatch('push',{data:{json:()=>({title:'Pessoa privada',text:'Mensagem sintética privada',href:'/mensagens/chat-sintetico',tag:'chat-sintetico'})}});
   expect(f.shown).toEqual([{title:'Lusorae',options:{body:'Tens atividade nova. Abre o Lusorae para ver.',tag:'lusorae-activity',icon:'/RedeSocial/icon-192.png',badge:'/RedeSocial/badge.png'}}]);
   await f.dispatch('notificationclick',{notification:{data:'/mensagens/chat-sintetico',close:()=>{}}});
   expect(f.navigated).toEqual(['https://pulsebreakpt.github.io/RedeSocial/']);
 });
});
