import { Fault } from '../../core/schema';
import type { Live, MediaRow } from '../../core/index';
import type { Backend } from './backend';

type Body = { error?: string; code?: Fault['code'] };
const fail = (b: Body, status: number) => new Fault(b.error ?? (status === 0 ? 'Estás sem internet.' : 'Algo correu mal, desculpa. Tenta outra vez.'), b.code ?? 'invalido');
async function post(path:string,body:unknown,expected?:string):Promise<unknown>{
  const r = await fetch(path, { method: 'POST', headers: { 'content-type':'application/json',...(expected&&{'x-largo-account':expected}) }, body: JSON.stringify(body ?? null), /* Tem de chegar mesmo com a página a fechar. */ keepalive: path.endsWith('/deletePost') }).catch(() => { throw Object.assign(fail({}, 0), { offline: true }); });
  const j=await r.json().catch(()=>({})) as Body;if(!r.ok){if(expected&&r.status===409&&j.error?.startsWith('A conta ativa mudou'))location.reload();throw fail(j,r.status);} return j;
}
export const remote=():Backend=>{
 let expected:string|undefined, known=false;
 const bus=typeof BroadcastChannel!=='undefined'?new BroadcastChannel('largo-session-changed'):undefined;
 bus?.addEventListener('message',()=>location.reload());
 const switched=()=>bus?.postMessage('changed');
 addEventListener('pageshow',e=>{if((e as PageTransitionEvent).persisted)location.reload();});
 return {
 rpc:(name,input)=>post(`/api/rpc/${name}`,input,expected),
 async auth(name,input){const result=await post(`/api/auth/${name}`,input,expected) as {me?:string;user?:string;ok?:boolean};if(name==='state'){if(known&&expected!==result.me){location.reload();throw new Fault('A sessão mudou.','entrar');}expected=result.me;known=true;}else if(result?.ok&&(['register','login','second','loginCode','reset','passkeyLogin','switchTo','logout','deleteAccount'].includes(name))){expected=result.user??(name==='switchTo'?(input as {user:string}).user:undefined);known=!!expected;switched();}return result;},url:(id)=>`/media/${encodeURIComponent(id)}`,
  // XMLHttpRequest porque o fetch ainda não diz quanto já subiu.
  upload: (file, { onProgress, asFile, ai, ...info }) => new Promise<MediaRow>((ok, no) => {
    const q = new URLSearchParams(Object.entries(info).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)])); if (asFile) q.set('ficheiro', '1'); if (ai) q.set('ai', '1');
    const r = new XMLHttpRequest(); r.open('POST', `/api/media?${q}`); r.responseType='json';if(expected)r.setRequestHeader('x-largo-account',expected); if(file.type) r.setRequestHeader('content-type', file.type); r.upload.onprogress = (e) => onProgress?.(e.loaded / e.total);
    r.onload = () => (r.status === 200 ? ok(r.response as MediaRow) : no(fail((r.response ?? {}) as Body, r.status))); r.onerror = () => no(fail({}, 0)); r.send(file);
  }),
  listen(on, connected) {
    let ws: WebSocket | undefined, wait = 500, timer = 0, over = false;
    const open = () => {
      ws = new WebSocket(`${location.origin.replace('http', 'ws')}/api/vivo`);
      ws.onopen = () => { wait = 500; connected(true); }; ws.onmessage=(e)=>{try{on(JSON.parse(String(e.data)) as Live);}catch{/* ignorar mensagem inválida */}};
      ws.onclose = (e) => { if (over) return; connected(false); if (e.code === 4001) { on({ t: 'saiu' }); return; } timer = window.setTimeout(open, wait * (0.7 + Math.random() * 0.6)); wait = Math.min(wait * 2, 20_000); };
    };
    const now = () => { if (ws?.readyState === WebSocket.CLOSED) { clearTimeout(timer); wait = 500; open(); } }; addEventListener('online', now); document.addEventListener('visibilitychange', now); open();
    return () => { over = true; clearTimeout(timer); removeEventListener('online', now); document.removeEventListener('visibilitychange', now); ws?.close(); };
  },
};};
