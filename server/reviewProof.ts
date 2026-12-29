/** Candidate only: proof of reserved gateway entry, not a Lusorae account session. */
import {createHash,randomBytes} from 'node:crypto';
const tokenFormat=/^[A-Za-z0-9_-]{43}$/;
const digest=(token:string)=>createHash('sha256').update(token).digest('hex');
type Entry={expires:number;timer:ReturnType<typeof setTimeout>;close:Set<()=>void>};
export class ReviewProofs {
 private readonly entries=new Map<string,Entry>();
 constructor(private readonly ttl=30*60_000,private readonly capacity=64,private readonly now=()=>Date.now()){
  if(!Number.isSafeInteger(ttl)||ttl<50||ttl>30*60_000||!Number.isSafeInteger(capacity)||capacity<1||capacity>64)throw Error('Invalid review proof limits.');
 }
 private drop(key:string){
  const entry=this.entries.get(key);if(!entry)return;
  this.entries.delete(key);clearTimeout(entry.timer);
  for(const close of entry.close){try{close();}catch{/* other connections still close */}}
  entry.close.clear();
 }
 private active(key:string){
  const entry=this.entries.get(key);if(!entry)return;
  if(entry.expires<=this.now()){this.drop(key);return;}return entry;
 }
 issue(previous?:string){
  // The caller MUST establish the reserved-entry authority independently.
  const prior=this.authenticate(previous);if(prior)this.drop(prior);
  for(const key of this.entries.keys())this.active(key);
  if(this.entries.size>=this.capacity)return;
  const token=randomBytes(32).toString('base64url'),key=digest(token),expires=this.now()+this.ttl;
  const timer=setTimeout(()=>this.drop(key),this.ttl);timer.unref?.();
  this.entries.set(key,{expires,timer,close:new Set()});return {token,maxAge:Math.ceil(this.ttl/1000)};
 }
 authenticate(token:string|undefined){
  if(!token||!tokenFormat.test(token))return;
  const key=digest(token);if(this.active(key))return key;
 }
 stillValid(key:string){return !!this.active(key);}
 /** Track a live HTTP/WS operation; revocation/expiry terminates it, never reroutes. */
 bind(key:string,close:()=>void):(()=>void)|undefined{
  const entry=this.active(key);if(!entry)return;
  entry.close.add(close);return ()=>entry.close.delete(close);
 }
 revoke(token:string|undefined){const key=this.authenticate(token);if(key)this.drop(key);}
 close(){for(const key of this.entries.keys())this.drop(key);}
}
