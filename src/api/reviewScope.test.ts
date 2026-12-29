import {afterEach,expect,it,vi} from 'vitest';
import {remote} from './remote';
import {REVIEW_BASE,reviewPath} from '../../core/reviewPrefix';
import {remotePath} from './reviewScope';
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});
it.each([false,true])('remote e media mantêm paths do workspace opt-in %s',async review=>{
 const calls:string[]=[],channels:string[]=[],sockets:string[]=[];
 vi.stubGlobal('fetch',vi.fn(async (url:string)=>{calls.push(url);return new Response('{}',{headers:{'content-type':'application/json'}});}));
 class Xhr{status=200;response={};responseType='';upload={onprogress:undefined};onload:()=>void=()=>{};onerror:()=>void=()=>{};open(_method:string,path:string){calls.push(path);}setRequestHeader(){}send(){this.onload();}}
 class Socket{onopen:unknown;onmessage:unknown;onclose:unknown;constructor(url:string){sockets.push(url);}close(){}}
 class Bus{constructor(name:string){channels.push(name);}addEventListener(){}postMessage(){}}
 vi.stubGlobal('XMLHttpRequest',Xhr);vi.stubGlobal('WebSocket',Socket);vi.stubGlobal('BroadcastChannel',Bus);
 const b=remote(review),prefix=review?REVIEW_BASE.slice(0,-1):'';
 await b.rpc('getMe');await b.auth('state');await b.upload(new Blob(['synthetic']),{name:'fixture'});expect(await b.url('fixture a')).toBe(prefix+'/media/fixture%20a');
 const stop=b.listen(()=>{},()=>{});try{expect(sockets).toEqual([location.origin.replace('http','ws')+prefix+'/api/vivo']);}finally{stop();}
 expect(calls).toEqual([prefix+'/api/rpc/getMe',prefix+'/api/auth/state',prefix+'/api/media?name=fixture']);expect(channels).toEqual([review?'lusorae-review-session-changed':'largo-session-changed']);
 expect(reviewPath('/api/oauth/google?apagar=1',review)).toBe(prefix+'/api/oauth/google?apagar=1');
 expect(remotePath('/api/oauth/google?apagar=1')).toBe('/api/oauth/google?apagar=1');
});
