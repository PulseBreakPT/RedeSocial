import {welcomeEmail,verificationEmail,newDeviceEmail,credentialEmail,reportReceiptEmail} from './emailTemplates';
import { limpa } from './pudim';
import type { UserRow } from './types';
// Entrar, sair e provar quem se é. Corre igual no servidor e na demonstração: muda só quem guarda e quem entrega os códigos.
import type { Ctx } from './ctx';
import { addOutside, appealOutside, openReport, outsideState, REASONS } from './mod';
import { createUser, eraseUser, handleFree, isReservedBrandHandle } from './people';
import { active, adultBetaRestricted, age, allows, blocked, minor, person } from './ctx';
import { pulse, quitCall, visitAnswer, visitAt, visitIn } from './visita';
import { closeDoors, doors, openDoor, peekAt } from './porta';
import { requireTermsForUgc } from './termsGate';
import { registrationClosed, haltRegistration } from './site';
import { Fault, bool, id, int, list, none, obj, one, opt, raw, text, type Check } from './schema';
import { Table, type Wrote } from './store';
import { tellTerms, TERMS } from './terms';
import { guessable } from './passwordStrength';
import { token, DAY, fold, HOUR, MIN } from './text';

export interface CredRow { id: string; email?: string; emailOk?: boolean; welcomePending?: boolean; phone?: string; phoneOk?: boolean; hash?: string; totp?: string; totpOn?: boolean; step?: number; recovery: string[]; authVersion?: number; failed: number; locked?: number; ext: string[] }
export interface SessionRow { id: string; user: string; at: number; seen: number; ua: string; ip: string; staffProof?: true; staffProofAt?: number; pushEpoch?: number }
export interface CodeRow { id: string; hash: string; until: number; tries: number; data?: string; ownerVersion?: number }
export interface PasskeyRow { id: string; user: string; key: string; counter: number; transports?: string[]; name: string; at: number }
export interface PushRow { id: string; user: string; session: string; sub: string }
export const createVault = (wrote: Wrote = () => {}) => ({
  creds: new Table<CredRow, 'email' | 'phone' | 'ext'>('s_creds', { email: (r) => r.email, phone: (r) => r.phone, ext: (r) => r.ext }, wrote),
  sessions: new Table<SessionRow, 'user'>('s_sessions', { user: (r) => r.user }, wrote), codes: new Table<CodeRow>('s_codes', {} as never, wrote),
  passkeys: new Table<PasskeyRow, 'user'>('s_passkeys', { user: (r) => r.user }, wrote), push: new Table<PushRow, 'user'>('s_push', { user: (r) => r.user }, wrote), kv: new Table<{ id: string; value: string }>('s_kv', {} as never, wrote),
});
export type Vault = ReturnType<typeof createVault>;
export interface Methods { server: boolean; adultBetaOnly?: boolean; email: boolean; sms: boolean; google: boolean; apple: boolean; passkeys: boolean; push?: string; ai: boolean; ice: { urls: string | string[]; username?: string; credential?: string }[]; maxUpload: number }
/** A versão do motor de demonstração não recebe chaves privadas do servidor. */
export interface TotpProtection {seal(value:string,context:string):string;open(value:string,context:string):string|undefined}
export interface AuthEnv {
  totpProtection?:TotpProtection;
  checkExposure?(value:string):Promise<void>;
  /** Caixa de email descartável, segundo a lista que vem com o servidor. */
  disposable?(email:string):boolean;
  /** OTP de baixa entropia: servidor usa MAC com chave que nunca é escrita na base. */
  codeDigest?(value:string):Promise<string>;
  x: Ctx; vault: Vault; methods: Methods; tokens: string[]; set(tokens: string[]): void; ua: string; ip: string; origin: string; site: string; admin?: string; allowFirstAdmin?: boolean;
  hash(p: string): Promise<string>; verify(p: string, h: string): Promise<boolean>; deliver(to: string, subject: string, body: string, options?: {internalChildAlert?: true; recoveryCode?: true}): Promise<void>; hit(key: string, max: number, per: number, back?: boolean): void; closed(sessions: string[]): void;
  passkeys(): Promise<typeof import('./passkeys')>;
}

const enc = new TextEncoder(), hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((k) => k.toString(16).padStart(2, '0')).join('');
export const digest = async (t: string) => hex(await crypto.subtle.digest('SHA-256', enc.encode(t)));
export { token };
const digits = () => { const a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0]! >= 4_294_000_000); return String(a[0]! % 1_000_000).padStart(6, '0'); };

// ---------- códigos de aplicação (TOTP, RFC 6238) ----------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const totpContext=(user:string,session?:string)=>session?`setup:${user}:${session}`:`credential:${user}`;
const readTotp=(a:AuthEnv,value:string,context:string)=>a.totpProtection?a.totpProtection.open(value,context):(/^[A-Z2-7]{16,128}$/.test(value)?value:undefined);
const sealTotp=(a:AuthEnv,value:string,context:string)=>a.totpProtection?a.totpProtection.seal(value,context):value;
const secret = () => [...crypto.getRandomValues(new Uint8Array(32))].map((b) => B32[b % 32]).join('');
export async function totp(key: string, step: number) {
  let bits = ''; for (const k of key) bits += B32.indexOf(k).toString(2).padStart(5, '0'); const raw = new Uint8Array(Math.floor(bits.length / 8)).map((_, i) => parseInt(bits.slice(i * 8, i * 8 + 8), 2)), msg = new DataView(new ArrayBuffer(8)); msg.setBigUint64(0, BigInt(step));
  const k = await crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']), h = new DataView(await crypto.subtle.sign('HMAC', k, msg.buffer)), o = h.getUint8(19) & 15; return String((h.getUint32(o) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
/** A validação criptográfica é assíncrona; o consumo é síncrono e confirma o estado atual. */
async function second(a: AuthEnv, c: CredRow, code: string, allowed: () => boolean): Promise<boolean> {
  const clean = code.replace(/\s/g, ''), now = Math.floor(a.x.now / 30000);
  if (/^\d{6}$/.test(clean)) {
    if (!c.totpOn || !c.totp) return false;
    const context=totpContext(c.id),key=readTotp(a,c.totp,context);if(!key)return false;
    for (const step of [now, now - 1, now + 1]) {
      if (step <= (c.step ?? 0) || await totp(key, step) !== clean) continue;
      const current = a.vault.creds.get(c.id);
      if (!current?.totpOn || current.totp !== c.totp || credentialVersion(current)!==credentialVersion(c) || step <= (current.step ?? 0)) return false;
      // Migra apenas após prova válida e sem espera entre revalidação e consumo.
      const stored=c.totp===key?sealTotp(a,key,context):c.totp;if(!allowed())return false;
      a.vault.creds.patch(c.id, { step, ...(stored!==c.totp&&{totp:stored}) }); return true;
    }
    return false;
  }
  const h = await digest(clean.toLowerCase()), current = a.vault.creds.get(c.id);
  if (!current?.totpOn || current.totp !== c.totp || credentialVersion(current)!==credentialVersion(c) || !current.recovery.includes(h) || !allowed()) return false;
  a.vault.creds.patch(c.id, { recovery: current.recovery.filter((r) => r !== h) }); return true;
}
const validCode = (r: CodeRow | undefined, now: number): r is CodeRow => !!r && r.until > now && r.tries < 5;
export const credentialVersion = (c: CredRow | undefined) => c?.authVersion ?? 0;
const currentVersion = (vault: Vault, who: string) => credentialVersion(vault.creds.get(who));
const stale = () => new Fault('O pedido passou do prazo. Entra outra vez.', 'proibido');
function sameSession(a:AuthEnv,c:CredRow,s:SessionRow) { if(!a.vault.creds.has(c.id)||currentVersion(a.vault,c.id)!==credentialVersion(c)||!a.vault.sessions.has(s.id))throw stale(); }
/** Avança falhas sem ressuscitar códigos entretanto usados ou substituídos. */
function failedCode(a: AuthEnv, r: CodeRow) { const current = a.vault.codes.get(r.id); if (current && current.hash === r.hash && current.data === r.data && current.until === r.until && current.ownerVersion===r.ownerVersion) { if (current.tries >= 4) a.vault.codes.del(r.id); else a.vault.codes.patch(r.id, { tries: current.tries + 1 }); } }


export const cleanEmail = (e: string) => { const v = e.trim().toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) || v.length > 200) throw new Fault('Esse email não parece estar certo. Vê se falta alguma coisa.'); return v; };
export const cleanPhone = (p: string) => { let v = p.replace(/[\s().-]/g, ''); if (/^9\d{8}$/.test(v)) v = `+351${v}`; if (v.startsWith('00')) v = `+${v.slice(2)}`; if (!/^\+[1-9]\d{7,14}$/.test(v)) throw new Fault('Escreve o número com o indicativo do país, por exemplo +351 912 345 678.'); return v; };
const contact = (t: string) => (t.includes('@') && t.trim().indexOf('@') > 0 ? { email: cleanEmail(t) } : /^[+\d\s().-]{9,}$/.test(t.trim()) ? { phone: cleanPhone(t) } : undefined);
const COMMON = new Set(['password', '12345678', '123456789', '1234567890', 'qwertyui', 'qwerty123', 'iloveyou', 'benfica1', 'portugal', 'password1', '11111111', '00000000', 'abcd1234', 'sporting', 'fcporto1']);
const strong = (p:string,handle:string,production=false) => { const clean=p.normalize('NFKC').toLowerCase(),min=production?15:8; if(COMMON.has(clean)||fold(clean)===handle||/^(.)\1+$/.test(clean)||/^(?:1234567890?|qwerty|password)+$/.test(clean)||production&&guessable(p,handle))throw new Fault('Essa palavra-passe adivinha-se num instante. Escolhe outra.');if([...clean].length<min)throw new Fault(`A palavra-passe precisa de pelo menos ${min} caracteres.`); };

const find = (a: AuthEnv, who: string): CredRow | undefined => { const k = contact(who); if (k?.email) return a.vault.creds.by('email', k.email)[0]; if (k?.phone) return a.vault.creds.by('phone', k.phone)[0]; const u = a.x.db.users.by('handle', who.trim().toLowerCase().replace(/^@/, ''))[0]; return u && a.vault.creds.get(u.id); };
export const sessionValid = (s: SessionRow, now: number) => s.at > now - 90 * DAY && s.seen > now - 30 * DAY;
export const staffSessionVerified = (vault: Vault, s: SessionRow, now: number) => !!s.staffProof && (s.staffProofAt ?? s.at) > now - 12 * HOUR && sessionValid(s, now) && accessOf(vault, s.user).two;
function removeSessions(vault: Vault, ids: string[]) { const set = new Set(ids); for (const id of ids) vault.sessions.del(id); for (const p of vault.push.all()) if (set.has(p.session)) vault.push.del(p.id); }
/** O navegador partilha a inscrição push entre contas, mas não a autorização.
 * Não terminar a sessão guardada nem desativar notificações noutro aparelho. */
function detachPush(vault:Vault,ids:string[]) {
 const set=new Set(ids);for(const id of set){const s=vault.sessions.get(id);if(s)vault.sessions.patch(id,{pushEpoch:(s.pushEpoch??0)+1});}
 for(const p of vault.push.all())if(set.has(p.session))vault.push.del(p.id);
}
export async function sessionOf(vault: Vault, t: string | undefined, now: number) {
  if (!t || !/^[A-Za-z0-9_-]{43}$/.test(t)) return;
  const s = vault.sessions.get(await digest(t)); if (!s) return;
  if (!sessionValid(s, now)) { removeSessions(vault, [s.id]); return; }
  // Renova só a atividade, não a validade absoluta nem a prova reforçada.
  return now - s.seen > HOUR ? vault.sessions.patch(s.id, { seen: now }) : s;
}
function invalidateCodes(vault: Vault, who: string, keep?: string) {
  for (const r of vault.codes.all()) if (r.id !== keep && (r.data === who || r.id === `chave:${who}` || r.id.startsWith('totp:') && r.data?.startsWith(`${who}:`) || r.id.startsWith('chave:reg:') && r.data?.startsWith(`${who}:`))) vault.codes.del(r.id);
}
function bumpAuth(vault:Vault,who:string){const c=vault.creds.get(who);if(c)vault.creds.patch(who,{authVersion:credentialVersion(c)+1});}
const liveContact = (c: CredRow | undefined, k: {email?:string;phone?:string} | undefined, verified = true) => !!c && !!k && (k.email ? c.email === k.email && (!verified || !!c.emailOk) : c.phone === k.phone && (!verified || !!c.phoneOk));

/** Tira tudo o que dá acesso a uma conta. Devolve as sessões que fechou. */
export function purge(vault: Vault, user: string) { const out = vault.sessions.by('user', user).map((k) => k.id); removeSessions(vault,out); invalidateCodes(vault,user); closeDoors(vault,user); vault.passkeys.by('user', user).forEach((p) => vault.passkeys.del(p.id)); vault.push.by('user', user).forEach((p) => vault.push.del(p.id)); vault.creds.del(user); return out; }
/** Termina as sessões sem mexer na conta. */
export function closeSessions(vault: Vault, user: string) { const out = vault.sessions.by('user', user).map((k) => k.id); removeSessions(vault,out); invalidateCodes(vault,user); bumpAuth(vault,user); return out; }
export const accessOf = (vault: Vault, user: string, now=Date.now()) => {const sessions=vault.sessions.by('user',user).filter(s=>sessionValid(s,now));return {sessions:sessions.length,two:!!vault.creds.get(user)?.totpOn||vault.passkeys.count('user',user)>0,...(sessions.length&&{lastAccess:Math.max(...sessions.map(s=>s.seen))})};};
// A instalação real só atribui o primeiro administrador ao contacto configurado e comprovado.
/** Quem declara ser menor não muda a data e tenta outra vez com o mesmo contacto: espera um dia. Guarda-se só a impressão do contacto. */
async function adultOnly(a:AuthEnv,i:{birth:string;contact?:string|undefined}) {
  const no=()=>new Fault('A beta inicial é reservada a pessoas com 18 anos ou mais.','proibido'), key=i.contact?`idade:${await digest(JSON.stringify(contact(i.contact)))}`:undefined, held=key?a.vault.codes.get(key):undefined;
  if(held&&held.until>a.x.now)throw no();
  if(!(age(i.birth,a.x.now)>=18)){if(key&&Number.isFinite(age(i.birth,a.x.now)))a.vault.codes.put({id:key,hash:'',until:a.x.now+DAY,tries:0});throw no();}
}
function bootstrapAdmin(a:AuthEnv,user:string) { const u=a.x.db.users.get(user),c=a.vault.creds.get(user); if(!a.admin||!u||!c||!(age(u.birth,a.x.now)>=18)||a.x.db.users.all().some(k=>k.role==='admin')) return; if((c.emailOk && c.email===a.admin)||(c.phoneOk && c.phone===a.admin)) a.x.db.users.patch(u.id,{role:'admin'}); }
export async function open(a: AuthEnv, user: string, staffProof=false, expectedVersion=currentVersion(a.vault,user)) {
  const u = a.x.db.users.get(user); if (!u) throw new Fault('Esta conta já não existe.', 'nada');
  const c = a.vault.creds.get(user), known = a.vault.sessions.by('user', user), t = token(), others: string[] = [], replaced: string[] = [], inactive:string[]=[]; for (const o of a.tokens) { const s = await sessionOf(a.vault, o, a.x.now); if (s && s.user !== user) {others.push(o);inactive.push(s.id);} else if (s) replaced.push(s.id); } const hashed=await digest(t);if(!a.vault.creds.has(user)||currentVersion(a.vault,user)!==expectedVersion||!a.x.db.users.has(user))throw stale();
  // Uma nova autenticação pode reativar a conta; sessões anteriores à
  // desativação nunca recuperam acesso, mesmo em registos legados.
  if(a.x.db.users.get(user)?.status==='desativada'){a.closed(closeSessions(a.vault,user));a.x.db.users.patch(user,{status:'ativa'});}removeSessions(a.vault,replaced);a.closed(replaced);detachPush(a.vault,inactive);
  if(a.x.db.users.get(user)?.inactiveWarning) a.x.db.users.patch(user,{seen:a.x.now,inactiveWarning:undefined});
  a.vault.sessions.put({ id: hashed, user, at: a.x.now, seen: a.x.now, ua: a.ua.slice(0, 200), ip: a.ip, ...(staffProof && {staffProof:true as const,staffProofAt:a.x.now}) }); a.set([t, ...others].slice(0, 6));
  if (c?.email && c.emailOk && a.methods.email && known.length && !known.some((s) => s.ua === a.ua.slice(0, 200))) {const msg=newDeviceEmail(a.site,a.origin,device(a.ua));void a.deliver(c.email,msg.subject,msg.body).catch(()=>{});}
  return { ok: true as const, user };
}
export const device = (ua: string) => { const b = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Navegador', o = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac OS/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : ''; return o ? `${b} em ${o}` : b; };
async function gate(a:AuthEnv,user:string){const c=a.vault.creds.get(user),version=credentialVersion(c); if(!c)throw stale();if(!c.totpOn)return open(a,user,false,version);const f=token(18),key=`2p:${await digest(f)}`;if(currentVersion(a.vault,user)!==version||!a.vault.creds.get(user)?.totpOn)throw stale();a.vault.codes.put({id:key,hash:'',until:a.x.now+10*MIN,tries:0,data:user,ownerVersion:version});return {need:'codigo' as const,flow:f};}

const codeDigest=(a:AuthEnv,value:string)=>a.codeDigest?a.codeDigest(value):digest(value);
async function issue(a: AuthEnv, purpose: string, to: string, subject: string, line: string, data?: string, session?: string) {
  const version=data?currentVersion(a.vault,data):undefined,code=digits(),k=`${purpose}:${to}`,hash=await codeDigest(a,`${k}:${code}`);
  if(session){const current=a.vault.sessions.get(session);if(!current||current.user!==data||!sessionValid(current,a.x.now)||currentVersion(a.vault,data!)!==version)throw stale();}
  if(data&&(!a.vault.creds.has(data)||currentVersion(a.vault,data)!==version))return;
  a.vault.codes.put({id:k,hash,until:a.x.now+10*MIN,tries:0,...(data&&{data,ownerVersion:version})});
  // O pedido tem o mesmo percurso de resposta, mesmo sem uma conta; o transporte não bloqueia a API.
  const send = (subject: string, body: string) => { void (purpose === 'recuperar' ? a.deliver(to,subject,body,{recoveryCode:true}) : a.deliver(to,subject,body)).catch(()=>{}); };
  if(to.includes('@')){const msg=verificationEmail(a.site,purpose,code);send(msg.subject,msg.body);}
  else send(`${code} é o teu código ${a.site}`, `${line}\n\nCódigo: ${code}\n\nVale durante 10 minutos. Nunca o partilhes: ninguém da equipa te vai pedir este código.${subject ? `\n\n${subject}` : ''}`);
}
async function redeem(a: AuthEnv, purpose: string, to: string, code: string, owner?: string) {
  // Colado do telemóvel, o código pode trazer espaços ou um traço.
  code=code.replace(/[\s-]/g,'');const k=`${purpose}:${to}`, hash=await codeDigest(a,`${k}:${code}`), r=a.vault.codes.get(k);
  // Numa operação pública, uma tentativa errada não pode revelar se foi
  // emitido um código para esse contacto, nem se expirou ou foi consumido.
  const unavailable=()=>new Fault(owner?'Este código já não é válido. Pede outro.':'O código não está certo ou já não é válido. Pede outro se necessário.');
  if (!validCode(r,a.x.now) || (owner && r.data!==owner) || !r.data || !a.vault.creds.has(r.data) || r.ownerVersion!==currentVersion(a.vault,r.data)) throw unavailable();
  try { a.hit(`usar-codigo-conta:${r.data}`,20,10*MIN); }
  catch(e) { if(!owner&&e instanceof Fault&&e.code==='limite')throw unavailable();throw e; }
  if (!/^\d{6}$/.test(code) || r.hash!==hash) { failedCode(a,r); throw owner?new Fault('O código não está certo.'):unavailable(); }
  // Nenhum await entre a leitura e o consumo, de modo que dois pedidos não o possam usar.
  a.vault.codes.del(k); return r;
}

const can = (a: AuthEnv, k: { email?: string | undefined; phone?: string | undefined }) => { if (k.phone ? !a.methods.sms : !a.methods.email) throw new Fault(k.phone ? 'Ainda não conseguimos enviar SMS a partir daqui.' : 'Ainda não conseguimos enviar emails a partir daqui.', 'nada'); };

const me = async (a: AuthEnv) => { const s = await sessionOf(a.vault, a.tokens[0], a.x.now); if (!s || !a.x.db.users.has(s.user) || a.x.db.users.get(s.user)?.status==='desativada') throw new Fault('Entra na tua conta para continuares.', 'entrar'); return { s, c: a.vault.creds.get(s.user) ?? a.vault.creds.put({ id: s.user, recovery: [], failed: 0, ext: [] }), u: a.x.db.users.get(s.user)! }; };
function sensitiveSession(a: AuthEnv,s:SessionRow,u:UserRow) {
  if(!a.methods.server) return;
  if(accessOf(a.vault,u.id).two && (!s.staffProof || a.x.now-(s.staffProofAt??s.at)>15*MIN)) throw new Fault('Volta a entrar com a autenticação reforçada antes de alterar a proteção da conta.','proibido');
  if(a.x.now-s.at>15*MIN) throw new Fault('Volta a entrar antes de alterar a proteção da conta.','proibido');
}
function revokeOthers(a: AuthEnv,who:string,keep?:string) { const out=a.vault.sessions.by('user',who).filter(s=>s.id!==keep).map(s=>s.id); removeSessions(a.vault,out); a.closed(out);invalidateCodes(a.vault,who);bumpAuth(a.vault,who);}
const dummy = new WeakMap<AuthEnv['hash'],Promise<string>>();
export function warmLoginDummy(hash:AuthEnv['hash']) { let d=dummy.get(hash); if(!d){d=hash(token());dummy.set(hash,d);} return d; }
function dummyHash(a:AuthEnv){return warmLoginDummy(a.hash);}
/** Aviso fora da sessão, exclusivamente a um contacto que já estava verificado. Nunca contém o novo contacto ou credenciais. */
/** Uma única tentativa de boas-vindas por novo registo com email confirmado. Não reenvia após falha ambígua. */
function sendWelcome(a:AuthEnv,user:string){const c=a.vault.creds.get(user);if(!a.methods.server||!a.methods.email||!c?.welcomePending||!c.email||!c.emailOk)return; a.vault.creds.patch(user,{welcomePending:false});const msg=welcomeEmail(a.site,a.origin);void a.deliver(c.email,msg.subject,msg.body).catch(()=>{});}
function credentialNotice(a:AuthEnv,c:CredRow,title:string){if(c.emailOk&&c.email&&a.methods.email){const msg=credentialEmail(a.site,a.origin,title);void a.deliver(c.email,msg.subject,msg.body).catch(()=>{});}}
/** Mudanças sensíveis pedem a palavra-passe outra vez, para um telemóvel esquecido em cima da mesa não chegar. */
async function prove(a: AuthEnv, c: CredRow, s: SessionRow, proof?: string) { if (!c.hash) { if(!a.vault.sessions.has(s.id)||currentVersion(a.vault,c.id)!==credentialVersion(c))throw stale(); if (a.methods.server && a.x.now - s.at > 15 * MIN) throw new Fault('Por segurança, sai e volta a entrar antes de fazeres isto.', 'proibido'); return; } a.hit(`prova:${c.id}`, 8, 15 * MIN); if (!proof || !await a.verify(proof, c.hash) || a.vault.creds.get(c.id)?.hash!==c.hash || currentVersion(a.vault,c.id)!==credentialVersion(c) || !a.vault.sessions.has(s.id)) throw new Fault('A palavra-passe não está certa.', 'proibido'); }

const op = <I, O>(check: Check<I>, run: (a: AuthEnv, i: I) => Promise<O>) => ({ check, run });
const codeKey = (code: string) => digest(`denuncia:${code.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/(.{4})(?=.)/g, '$1-')}`);
const visitor = async (key: string) => (await digest(`visita:${key}`)).slice(0, 24);
export const authOps = {
  state: op(none, async (a) => { const list = []; for (const t of a.tokens) { const s = await sessionOf(a.vault, t, a.x.now), u = s && a.x.db.users.get(s.user); if (s && u && u.status!=='desativada') list.push({ ...person({ ...a.x, me: u.id }, u), current: t === a.tokens[0] }); } const s = await sessionOf(a.vault, a.tokens[0], a.x.now); if (s && a.x.now - s.seen > HOUR) a.vault.sessions.patch(s.id, { seen: a.x.now, ip: a.ip }); const current=s&&a.x.db.users.get(s.user);if (current&&current.status!=='desativada') tellTerms(a.x, current.id); return { me: current&&current.status!=='desativada'?current.id:undefined, accounts: list, methods: a.methods, registrationClosed: registrationClosed(a.x) }; }),
  /** Um encontro ou uma chamada abertos a quem não tem conta. Do outro lado só fica a impressão da chave de cada pessoa. */
  visit: op(visitIn.look, async (a, i) => { const s = await sessionOf(a.vault, a.tokens[0], a.x.now); return visitAt(a.x, i.token, i.key && await visitor(i.key), s?.user); }),
  visitAnswer: op(visitIn.answer, async (a, i) => { a.hit(`responder:${a.ip}`, 30, HOUR); return visitAnswer(a.x, i, await visitor(i.key)); }),
  visitPulse: op(visitIn.pulse, async (a, i) => { const out = pulse(a.x, i, await visitor(i.key), () => a.hit(`bater:${a.ip}`, 20, HOUR)); return { ...out, ...(out.state === 'dentro' && { ice: a.methods.ice }) }; }),
  visitLeave: op(visitIn.leave, async (a, i) => { quitCall(a.x, i.token, await visitor(i.key)); return { ok: true }; }),
  /** Denunciar sem conta. O código de acompanhamento só aparece aqui: guarda-se apenas a sua impressão. */
  denounce: op(obj({ link: text(600, 3), reason: one(...REASONS), note: text(2000, 20), name: opt(text(80, 2)), email: opt(text(200, 3)), good: bool }), async (a, i) => {
    a.hit(`denuncia:${a.ip}`, 6, HOUR); if (!i.good) throw new Fault('Confirma que o que escreveste é verdade, tanto quanto sabes.'); const email = i.email && cleanEmail(i.email), code = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b, k) => `${k && k % 4 === 0 ? '-' : ''}${'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]}`).join('');
    openReport(a.x, { link: i.link, reason: i.reason, note: i.note, name: i.name, email, origin: a.origin, code: await digest(`denuncia:${code}`) });
    if(email){const msg=reportReceiptEmail(a.origin,code);a.x.env.write?.(email,msg.subject,msg.body);}return {code};
  }),
  denounced: op(obj({ code: text(20, 12) }), async (a, i) => { a.hit(`denunciado:${a.ip}`, 30, 10 * MIN); return outsideState(a.x, await codeKey(i.code)); }),
  denounceMore: op(obj({ code: text(20, 12), text: text(1000, 10) }), async (a, i) => { a.hit(`denunciado:${a.ip}`, 30, 10 * MIN); addOutside(a.x, await codeKey(i.code), i.text); return { ok: true }; }),
  denounceAppeal: op(obj({ code: text(20, 12), text: text(1000, 10) }), async (a, i) => { a.hit(`denunciado:${a.ip}`, 30, 10 * MIN); const key = await codeKey(i.code); appealOutside(a.x, key, i.text); return outsideState(a.x, key); }),
  /** O que o autor abriu a quem não tem conta. Fechada, caducada ou inventada, a resposta é a mesma. */
  peek: op(obj({ token: raw(40) }), async (a, i) => {
    a.hit(`ver:${a.ip}`, 60, MIN); const s = await sessionOf(a.vault, a.tokens[0], a.x.now), viewer = s && a.x.db.users.get(s.user), k = viewer && adultBetaRestricted(a.x, viewer) ? undefined : peekAt(a.x, a.vault, i.token, viewer?.id);
    if (!k) throw new Fault('Esta ligação já não está aberta.', 'nada'); return k;
  }),
  /** Abrir, renovar, ver e fechar as minhas ligações para quem não tem conta. */
  openDoor: op(obj({ post: opt(id) }), async (a, i) => { const { u } = await me(a); a.hit(`abrir:${u.id}`, 30, HOUR); requireTermsForUgc({ ...a.x, me: u.id }); return openDoor(a, u.id, token(24), i.post); }),
  closeDoor: op(obj({ post: opt(id), all: opt(bool) }), async (a, i) => { const { u } = await me(a); return { n: closeDoors(a.vault, u.id, i.all ? undefined : { post: i.post }) }; }),
  doors: op(none, async (a) => { const { u } = await me(a); return doors(a, u.id); }),
  /** Diz logo se o nome de utilizador está livre e propõe outros parecidos. */
  tryHandle: op(obj({ handle: text(20) }), async (a, i) => { a.hit(`nome:${a.ip}`, 90, 10 * MIN); const free = (h: string) => { try { handleFree(a.x, h); return true; } catch { return false; } }, h = i.handle.toLowerCase(); if (free(h)) return { free: true, ideas: [] as string[] }; if(isReservedBrandHandle(h))return {free:false,ideas:[] as string[]}; const base = h.replace(/[^a-z0-9_.]/g, '').slice(0, 16), year = new Date(a.x.now).getFullYear() % 100; return { free: false, ideas: !base ? [] : [`${base}.pt`, `${base}_`, `o.${base}`, `${base}${year}`, `${base}2`, `${base}3`].filter(free).slice(0, 3) }; }),
  register: op(obj({ name: text(60, 2), handle: text(20, 3), birth: text(10, 10), contact: opt(text(200)), password: opt(raw(200)), tone: opt(int(0,5)), flow: opt(text(60)), termsVersion: opt(text(32,10)), localityId: opt(text(40)), /** Uma terra que não está na lista, quase sempre lá fora. */ city: opt(text(60)) }), async (a, i) => {
    a.hit(`registo:${a.ip}`,8,HOUR); haltRegistration(a.x); if(a.x.env.adultBetaOnly)await adultOnly(a,i); if ((a.methods.server || i.termsVersion!==undefined) && i.termsVersion!==TERMS) throw new Fault('Lê e aceita os termos em vigor antes de criar conta. Se mudaram, atualiza a página.'); i.name=limpa(i.name); let k=i.contact?contact(i.contact):undefined, ext:string[]=[], ok=false;
    if(i.password) {strong(i.password,i.handle.toLowerCase(),a.methods.server);await a.checkExposure?.(i.password);}
    if(k?.email&&a.disposable?.(k.email))throw new Fault('Esse email é de uma caixa temporária. Usa um que continue a ser teu amanhã.');
    const hash=i.password?await a.hash(i.password):undefined;
    let externalCode:CodeRow|undefined;
    if(i.flow){ externalCode=a.vault.codes.get(`ext:${await digest(i.flow)}`); if(!validCode(externalCode,a.x.now)||!externalCode.data) throw stale(); const d=JSON.parse(externalCode.data) as {ext:string;email?:string}; ext=[d.ext]; if(!d.ext || a.vault.creds.by('ext',d.ext).length) throw stale(); if(d.email){k={email:cleanEmail(d.email)};ok=true;} }
    else if(a.methods.server){if(!k)throw new Fault('Escreve o teu email ou número de telemóvel.'); if(!hash)throw new Fault('Escolhe uma palavra-passe.');}
    const locality=i.localityId?await (await import('./localidades')).localityById(i.localityId):undefined;
    if(i.localityId&&!locality)throw new Fault('Escolhe uma localidade da lista ou deixa o campo em branco.');
    // As verificações decorrem depois de calcular o hash, sem esperas antes da criação da conta.
    // A administração pode pôr as inscrições em pausa enquanto estas esperas decorrem.
    haltRegistration(a.x);
    let previous:CredRow|undefined;
    if(k?.email){const old=a.vault.creds.by('email',k.email)[0];if(old){if(ok&&!old.emailOk) previous=old;else throw new Fault('Já há uma conta com este email. Entra ou recupera a palavra-passe.','conflito');}}
    if(k?.phone&&a.vault.creds.by('phone',k.phone).length)throw new Fault('Já há uma conta com este número. Entra ou recupera a palavra-passe.','conflito');
    const first=!a.vault.creds.size&&(!a.methods.server||a.allowFirstAdmin===true), u=createUser(a.x,{name:i.name,handle:i.handle,birth:i.birth,privateByDefault:a.methods.server,quietCity:true,...((locality||i.city)&&{city:locality?.name??limpa(i.city!)}),...(i.tone!==undefined&&{tone:i.tone})});
    if(externalCode)a.vault.codes.del(externalCode.id);
    if(previous){a.vault.creds.patch(previous.id,{email:undefined,emailOk:false});invalidateCodes(a.vault,previous.id);bumpAuth(a.vault,previous.id);}
    if(i.termsVersion===TERMS) a.x.db.users.patch(u.id,{termsAccepted:{v:TERMS,at:a.x.now}});
    a.vault.creds.put({id:u.id,recovery:[],failed:0,ext,...k,...(a.methods.server&&k?.email&&{welcomePending:true}),...(ok&&{emailOk:true}),...(hash&&{hash})});
    if(first&&!a.admin&&age(u.birth,a.x.now)>=18)a.x.db.users.patch(u.id,{role:'admin'});else bootstrapAdmin(a,u.id);
    if(k?.email&&!ok&&a.methods.email) await issue(a,'contacto',k.email,'','Confirma o teu email para poderes recuperar a conta.',u.id);
    const opened=await open(a,u.id);if(ok)sendWelcome(a,u.id);return opened;

  }),
  login: op(obj({who:text(200,1),password:raw(200)}),async(a,i)=>{
    a.hit(`entrar-minuto:${a.ip}`,5,MIN);a.hit(`entrar:${a.ip}`,20,10*MIN);a.hit(`entrar-identificador:${fold(i.who.trim()).replace(/^@/,'')}`,20,10*MIN);let c:CredRow|undefined;try{c=find(a,i.who);}catch{/* mensagem genérica */}
    const wrong=()=>new Fault('O nome ou a palavra-passe não estão certos.','proibido');
    if(!c?.hash||(c.locked??0)>a.x.now){await a.verify(i.password,await dummyHash(a));throw wrong();}
    const hash=c.hash, valid=await a.verify(i.password,hash), current=a.vault.creds.get(c.id);
    if(!current||current.hash!==hash||credentialVersion(current)!==credentialVersion(c)||(current.locked??0)>a.x.now)throw wrong();
    if(!valid){const failed=current.failed+1;a.vault.creds.patch(c.id,{failed:failed>=8?0:failed,...(failed>=8&&{locked:a.x.now+15*MIN})});throw wrong();}
    a.hit(`entrar-minuto:${a.ip}`,5,MIN,true);
    // Atualiza silenciosamente os hashes antigos quando se prova a palavra-passe.
    let upgrade:string|undefined;if(a.methods.server&&/^scrypt\$[^$]+\$[^$]+$/.test(hash))upgrade=await a.hash(i.password);
    if(a.vault.creds.get(c.id)?.hash!==hash||currentVersion(a.vault,c.id)!==credentialVersion(c)||(a.vault.creds.get(c.id)?.locked??0)>a.x.now)throw wrong();
    a.vault.creds.patch(c.id,{failed:0,locked:undefined,...(upgrade&&{hash:upgrade})});return gate(a,c.id);
  }),
  second:op(obj({flow:text(60),code:text(20)}),async(a,i)=>{
    a.hit(`2p-minuto:${a.ip}`,5,MIN);a.hit(`2p:${a.ip}`,20,10*MIN);const k=`2p:${await digest(i.flow)}`,r=a.vault.codes.get(k),c=r?.data?a.vault.creds.get(r.data):undefined;
    if(!validCode(r,a.x.now)||!c?.totpOn||r.ownerVersion!==credentialVersion(c))throw stale();a.hit(`2p-conta:${c.id}`,20,10*MIN);
    const claim=()=>{const current=a.vault.codes.get(k);if(!validCode(current,a.x.now)||current.data!==c.id||current.until!==r.until||current.ownerVersion!==credentialVersion(c))return false;a.vault.codes.del(k);return true;};
    if(!await second(a,c,i.code,claim)){failedCode(a,r);throw new Fault('O código não está certo.');}a.hit(`2p-minuto:${a.ip}`,5,MIN,true);return open(a,c.id,true,credentialVersion(c));
  }),
  /** Só contactos confirmados recuperam ou entram. O retorno não revela a existência da conta. */
  sendCode:op(obj({to:text(200,3),why:one('recuperar','entrar')}),async(a,i)=>{
    const k=contact(i.to);if(!k)throw new Fault('Escreve o email ou o número de telemóvel da conta.');can(a,k);const to=(k.email??k.phone)!;a.hit(`codigo:${a.ip}`,10,HOUR);a.hit(`codigo:${to}`,4,15*MIN);
    const c=find(a,to);if(c&&liveContact(c,k))await issue(a,i.why,to,'',i.why==='entrar'?'Usa este código para entrares.':'Usa este código para escolheres uma palavra-passe nova.',c.id);else await codeDigest(a,`${i.why}:${to}:${digits()}`);return {to};
  }),
  loginCode:op(obj({to:text(200,3),code:text(10,6)}),async(a,i)=>{
    const k=contact(i.to);if(!k)throw new Fault('Escreve um contacto válido.');const to=(k.email??k.phone)!;a.hit(`usar-minuto:${a.ip}`,5,MIN);a.hit(`usar:${a.ip}`,20,10*MIN);a.hit(`usar-contacto:${to}`,20,10*MIN);
    const r=await redeem(a,'entrar',to,i.code);a.hit(`usar-minuto:${a.ip}`,5,MIN,true);const c=a.vault.creds.get(r.data);if(!c||!liveContact(c,k)||r.ownerVersion!==credentialVersion(c))throw stale();return gate(a,c.id);
  }),
  reset:op(obj({to:text(200,3),code:text(10,6),password:raw(200)}),async(a,i)=>{
    const k=contact(i.to);if(!k)throw new Fault('Escreve um contacto válido.');const to=(k.email??k.phone)!;a.hit(`usar-minuto:${a.ip}`,5,MIN);a.hit(`usar:${a.ip}`,20,10*MIN);a.hit(`usar-contacto:${to}`,20,10*MIN);strong(i.password,'',a.methods.server);await a.checkExposure?.(i.password);
    const r=await redeem(a,'recuperar',to,i.code);a.hit(`usar-minuto:${a.ip}`,5,MIN,true);const c=a.vault.creds.get(r.data);if(!c||!liveContact(c,k)||r.ownerVersion!==credentialVersion(c))throw stale();strong(i.password,a.x.db.users.get(c.id)?.handle??'',a.methods.server);
    if(c.hash&&await a.verify(i.password,c.hash))throw new Fault('Escolhe uma palavra-passe diferente da atual.');const hash=await a.hash(i.password),current=a.vault.creds.get(c.id);if(!current||current.hash!==c.hash||credentialVersion(current)!==credentialVersion(c)||!liveContact(current,k))throw stale();
    revokeOthers(a,c.id);a.vault.creds.patch(c.id,{hash,failed:0,locked:undefined});credentialNotice(a,c,'Recuperação da palavra-passe concluída');return gate(a,c.id);
  }),

  switchTo: op(obj({user:id}),async(a,i)=>{
    const entries:(readonly [string,SessionRow])[]=[];for(const t of a.tokens){const s=await sessionOf(a.vault,t,a.x.now);if(s)entries.push([t,s]);}
    const selected=entries.find(([,s])=>s.user===i.user),u=a.x.db.users.get(i.user),current=selected&&a.vault.sessions.get(selected[1].id);
    if(!selected||!u||u.status==='desativada'||!current||!sessionValid(current,a.x.now))throw new Fault('Entra outra vez nessa conta.','entrar');
    detachPush(a.vault,entries.filter(([t])=>t!==selected[0]).map(([,s])=>s.id));
    a.set([selected[0],...a.tokens.filter(t=>t!==selected[0])]);return {ok:true};
  }),
  logout: op(obj({ all: opt(bool) }), async (a, i) => { const out = i.all ? a.tokens : a.tokens.slice(0, 1), ids = []; for (const t of out) { const h = await digest(t); ids.push(h); a.vault.sessions.del(h); for (const p of a.vault.push.all()) if (p.session === h) a.vault.push.del(p.id); } a.closed(ids); a.set(i.all ? [] : a.tokens.slice(1)); return { ok: true }; }),
  security: op(none, async (a) => { const { s, c } = await me(a), hide = (e?: string) => e && (e.includes('@') ? e.replace(/^(.{2}).*(@.*)$/, '$1…$2') : `${e.slice(0, 4)} … ${e.slice(-3)}`); return { password: !!c.hash, email: hide(c.email), emailOk: !!c.emailOk, phone: hide(c.phone), phoneOk: !!c.phoneOk, totp: !!c.totpOn, recovery: c.recovery.length, google: c.ext.some((e) => e.startsWith('google:')), apple: c.ext.some((e) => e.startsWith('apple:')), passkeys: a.vault.passkeys.by('user', c.id).map((p) => ({ id: p.id, name: p.name, at: p.at })), sessions: a.vault.sessions.by('user', c.id).sort((m, n) => n.seen - m.seen).map((k) => ({ id: k.id, device: device(k.ua), ip: k.ip, at: k.at, seen: k.seen, current: k.id === s.id })) }; }),
  revoke: op(obj({ session: opt(id) }), async (a, i) => { const { s } = await me(a), out = a.vault.sessions.by('user', s.user).filter((k) => (i.session ? k.id === i.session : k.id !== s.id)).map((k) => k.id); for (const o of out) { a.vault.sessions.del(o); for (const p of a.vault.push.all()) if (p.session === o) a.vault.push.del(p.id); } a.closed(out);invalidateCodes(a.vault,s.user);bumpAuth(a.vault,s.user); return { n: out.length }; }),
  setPassword: op(obj({ old: opt(raw(200)), password: raw(200) }), async (a, i) => { const {s,c,u}=await me(a);sensitiveSession(a,s,u);await prove(a,c,s,i.old);if(c.hash&&i.old?.normalize('NFKC')===i.password.normalize('NFKC'))throw new Fault('Escolhe uma palavra-passe diferente da atual.');strong(i.password,u.handle,a.methods.server);await a.checkExposure?.(i.password);const hash=await a.hash(i.password);if(a.vault.creds.get(c.id)?.hash!==c.hash||currentVersion(a.vault,c.id)!==credentialVersion(c)||!a.vault.sessions.has(s.id))throw stale();a.vault.creds.patch(c.id,{hash});revokeOthers(a,c.id,s.id);credentialNotice(a,c,'Palavra-passe alterada');return {ok:true}; }),
  /** Confirma a palavra-passe sem mudar nada: abre as conversas trancadas. */
  confirm: op(obj({ proof: opt(raw(200)) }), async (a, i) => { const { s, c } = await me(a); await prove(a, c, s, i.proof); return { ok: true as const, has: !!c.hash }; }),
  /** Quem, da agenda desta pessoa, já cá está. Os contactos servem só para esta comparação e não são guardados. */
  matchContacts: op(obj({ contacts: list(text(200), 1000) }), async (a, i) => {
    const { s,u } = await me(a), x = { ...a.x, me: s.user }; if(!active(x,u)||u.memorial)throw new Fault('Esta conta não pode procurar contactos.','proibido'); a.hit(`agenda:${s.user}`, 5, HOUR); const out = new Set<string>();
    for (const t of i.contacts) { let c: CredRow | undefined; try { const k = contact(t); c = k && find(a, t); if (!c || !(k!.email ? c.emailOk : c.phoneOk)) continue; } catch { continue; } const u = a.x.db.users.get(c.id); if (u && u.id !== s.user && active(x, u) && !blocked(x, s.user, u.id) && !minor(x, u) && allows(x, u.id, u.settings.pedidos)) out.add(u.id); }
    return [...out].map((k) => person(x, k));
  }),
  contactStart:op(obj({to:text(200,3),proof:opt(raw(200))}),async(a,i)=>{
    const {s,c,u}=await me(a),k=contact(i.to);if(!k)throw new Fault('Escreve um email ou um número de telemóvel.');can(a,k);sensitiveSession(a,s,u);await prove(a,c,s,i.proof);sameSession(a,c,s);a.hit(`contacto:${c.id}`,5,HOUR);const to=(k.email??k.phone)!;a.hit(`contacto-envio:${to}`,4,HOUR);
    const o=find(a,i.to);if(o&&o.id!==c.id&&(k.email?o.emailOk:o.phoneOk))throw new Fault('Esse contacto já pertence a outra conta.','conflito');await issue(a,`contacto-alteracao:${s.id}`,to,'','Confirma este contacto na tua conta.',c.id,s.id);if(k.email&&c.email!==k.email&&currentVersion(a.vault,c.id)===credentialVersion(c)&&a.vault.sessions.has(s.id))credentialNotice(a,c,'Pedido de alteração de email');return {to};
  }),
  contactConfirm:op(obj({to:text(200,3),code:text(10,6)}),async(a,i)=>{
    const {s,c,u}=await me(a),k=contact(i.to);if(!k)throw new Fault('Escreve um contacto válido.');const to=(k.email??k.phone)!;sensitiveSession(a,s,u);a.hit(`contacto-confirmar:${c.id}`,20,10*MIN);
    // A prova da palavra-passe feita numa sessão não autoriza outra sessão a mudar o contacto.
    // Códigos antigos sem vínculo só podem confirmar o próprio endereço ainda não verificado do registo.
    const scoped=`contacto-alteracao:${s.id}`, registering=liveContact(c,k,false)&&!liveContact(c,k);
    const purpose=a.vault.codes.has(`${scoped}:${to}`)||!registering?scoped:'contacto';
    const r=await redeem(a,purpose,to,i.code,c.id);if(r.data!==c.id||r.ownerVersion!==credentialVersion(c)||!a.vault.sessions.has(s.id))throw stale();
    const o=find(a,to);if(o&&o.id!==c.id){if(k.email?o.emailOk:o.phoneOk)throw new Fault('Esse contacto já pertence a outra conta.','conflito');a.vault.creds.patch(o.id,k.email?{email:undefined,emailOk:false}:{phone:undefined,phoneOk:false});invalidateCodes(a.vault,o.id);bumpAuth(a.vault,o.id);}
    a.vault.creds.patch(c.id,k.email?{email:k.email,emailOk:true}:{phone:k.phone,phoneOk:true});revokeOthers(a,c.id,s.id);bootstrapAdmin(a,c.id);if(k.email&&c.email!==k.email)credentialNotice(a,c,'Email da conta alterado');if(k.email)sendWelcome(a,c.id);return {ok:true};
  }),
  totpStart:op(obj({proof:opt(raw(200))}),async(a,i)=>{
    const {s,c,u}=await me(a);sensitiveSession(a,s,u);if(c.totpOn)throw new Fault('A verificação em dois passos já está ligada.');await prove(a,c,s,i.proof);sameSession(a,c,s);a.hit(`totp-config:${c.id}`,5,HOUR);const key=secret();
    a.vault.codes.put({id:`totp:${s.id}`,hash:'',until:a.x.now+10*MIN,tries:0,data:`${c.id}:${sealTotp(a,key,totpContext(c.id,s.id))}`,ownerVersion:credentialVersion(c)});return {key,uri:`otpauth://totp/${encodeURIComponent(`${a.site}:${u.handle}`)}?secret=${key}&issuer=${encodeURIComponent(a.site)}`};
  }),
  totpOn:op(obj({code:text(10,6)}),async(a,i)=>{
    const {c,s,u}=await me(a);sensitiveSession(a,s,u);a.hit(`totp-confirmar:${c.id}`,10,10*MIN);const k=`totp:${s.id}`,r=a.vault.codes.get(k),stored=r?.data?.startsWith(`${c.id}:`)?r.data.slice(c.id.length+1):undefined;
    if(c.totpOn||!validCode(r,a.x.now)||!stored||r.ownerVersion!==credentialVersion(c))throw new Fault('Começa de novo.');const key=readTotp(a,stored,totpContext(c.id,s.id));if(!key)throw new Fault('Começa de novo.');const now=Math.floor(a.x.now/30000);let step:number|undefined;
    if(/^\d{6}$/.test(i.code))for(const n of [now,now-1,now+1])if(await totp(key,n)===i.code){step=n;break;}
    if(step===undefined){failedCode(a,r);throw new Fault('O código não está certo. Confirma a hora do telemóvel.');}
    const pending=a.vault.codes.get(k);if(!validCode(pending,a.x.now)||pending.data!==r.data||pending.ownerVersion!==currentVersion(a.vault,c.id)||a.vault.creds.get(c.id)?.totpOn||!a.vault.sessions.has(s.id))throw stale();const encrypted=sealTotp(a,key,totpContext(c.id));a.vault.codes.del(k);
    revokeOthers(a,c.id,s.id);const result=await codes(a,c.id,{totp:encrypted,step,totpOn:true},s.id);a.vault.sessions.patch(s.id,{staffProof:true,staffProofAt:a.x.now});return result;
  }),
  recoveryCodes:op(obj({proof:opt(raw(200))}),async(a,i)=>{const {s,c,u}=await me(a);if(!c.totpOn)throw new Fault('Liga primeiro a verificação em dois passos.');sensitiveSession(a,s,u);await prove(a,c,s,i.proof);sameSession(a,c,s);a.hit(`codigos-recurso:${c.id}`,5,HOUR);return codes(a,c.id,{},s.id);}),
  totpOff:op(obj({proof:opt(raw(200))}),async(a,i)=>{const {s,c,u}=await me(a);sensitiveSession(a,s,u);if(u.role!=='pessoa'&&a.methods.server&&!a.vault.passkeys.count('user',c.id))throw new Fault('A equipa deve manter uma forma de autenticação reforçada.','proibido');await prove(a,c,s,i.proof);sameSession(a,c,s);if(a.x.db.users.get(c.id)?.role!=='pessoa'&&a.methods.server&&!a.vault.passkeys.count('user',c.id))throw new Fault('A equipa deve manter uma forma de autenticação reforçada.','proibido');a.vault.creds.patch(c.id,{totp:undefined,totpOn:false,recovery:[],step:undefined});revokeOthers(a,c.id,s.id);return {ok:true};}),

  passkeyLoginStart: op(none, async (a) => { a.hit(`chave-inicio:${a.ip}`,30,10*MIN); return (await a.passkeys()).loginStart(a); }),
  passkeyLogin: op(obj({ flow: text(60), response: raw(20000) }), async (a, i) => { a.hit(`chave:${a.ip}`, 30, 10 * MIN); const proof=await (await a.passkeys()).login(a,i.flow,i.response);return open(a,proof.user,true,proof.version); }),
  passkeyAddStart: op(obj({proof:opt(raw(200))}), async (a,i) => { const {c,u,s}=await me(a);sensitiveSession(a,s,u);await prove(a,c,s,i.proof);sameSession(a,c,s);a.hit(`chave-config:${c.id}`,5,HOUR);return (await a.passkeys()).addStart(a,c.id,u.handle,u.name,s.id,credentialVersion(c)); }),
  passkeyAdd: op(obj({ response: raw(20000), name: opt(text(40)) }), async (a, i) => { const { c, u, s } = await me(a); sensitiveSession(a,s,u);await (await a.passkeys()).add(a,c.id,i.response,i.name||device(a.ua),s.id,credentialVersion(c));revokeOthers(a,c.id,s.id);return {ok:true}; }),
  passkeyName: op(obj({ id: raw(1000), name: text(40, 1) }), async (a, i) => { const { c } = await me(a), p = a.vault.passkeys.get(i.id); if (p?.user !== c.id) throw new Fault('Esta chave não é tua.', 'proibido'); a.vault.passkeys.patch(p.id, { name: i.name }); return { ok: true }; }),
  passkeyRemove: op(obj({ id: raw(1000), proof: opt(raw(200)) }), async (a, i) => { const { s, c, u } = await me(a), p = a.vault.passkeys.get(i.id); sensitiveSession(a,s,u); if(u.role!=='pessoa' && a.methods.server && !c.totpOn && a.vault.passkeys.count('user',c.id)===1) throw new Fault('A equipa deve manter uma forma de autenticação reforçada.','proibido'); if (p?.user !== c.id) throw new Fault('Esta chave não é tua.', 'proibido'); if (!c.hash && !c.emailOk && !c.phoneOk && !c.ext.length && a.vault.passkeys.count('user', c.id) === 1) throw new Fault('É a tua única forma de entrar. Junta primeiro uma palavra-passe ou um email.'); await prove(a,c,s,i.proof);sameSession(a,c,s);if(!a.vault.passkeys.has(p.id))throw stale();if(a.x.db.users.get(c.id)?.role!=='pessoa'&&a.methods.server&&!a.vault.creds.get(c.id)?.totpOn&&a.vault.passkeys.count('user',c.id)===1)throw new Fault('A equipa deve manter uma forma de autenticação reforçada.','proibido');a.vault.passkeys.del(p.id); revokeOthers(a,c.id,s.id); return { ok: true }; }),

  pushOn:op(obj({sub:raw(4000)}),async(a,i)=>{const {s,c}=await me(a),sub=parsePushSubscription(i.sub);a.hit(`push:${c.id}`,10,HOUR);const key=await digest(sub.endpoint),old=a.vault.push.get(key);sameSession(a,c,s);if((a.vault.sessions.get(s.id)?.pushEpoch??0)!==(s.pushEpoch??0))throw stale();const u=a.x.db.users.get(c.id);if(!active(a.x,u)||u.memorial)throw new Fault('Esta conta não pode ativar notificações.','proibido');if(old&&old.user!==c.id)throw new Fault('Esta subscrição pertence a outra conta.','proibido');a.vault.push.put({id:key,user:c.id,session:s.id,sub:JSON.stringify(sub)});return {ok:true};}),
  pushStatus:op(obj({endpoint:raw(2000)}),async(a,i)=>{
    const {s,c}=await me(a),key=await digest(i.endpoint);sameSession(a,c,s);
    const p=a.vault.push.get(key),u=a.x.db.users.get(c.id),live=a.vault.sessions.get(s.id);
    return {on:!!live&&sessionValid(live,a.x.now)&&active(a.x,u)&&!u.memorial&&p?.user===c.id&&p.session===s.id};
  }),
  pushOff:op(obj({endpoint:raw(2000)}),async(a,i)=>{const {c}=await me(a),key=await digest(i.endpoint);if(a.vault.push.get(key)?.user===c.id)a.vault.push.del(key);return {ok:true};}),
  deleteAccount: op(obj({ proof: opt(raw(200)), handle: text(20) }), async (a, i) => { const { s, c, u } = await me(a); if (i.handle.toLowerCase().replace(/^@/, '') !== u.handle) throw new Fault('Escreve o teu nome de utilizador para confirmar.'); sensitiveSession(a,s,u); await prove(a,c,s,i.proof);sameSession(a,c,s);let out: string[] = []; eraseUser({ ...a.x, me: c.id }, c.id, () => { out = purge(a.vault, c.id); }); a.closed(out); a.set(a.tokens.slice(1)); return { ok: true }; }),
};
/** Web Push só aceita fornecedores conhecidos, sem userinfo, IP, portas alternativas ou fragmentos. */
export function parsePushSubscription(rawSub:string) {
  try {const sub=JSON.parse(rawSub) as {endpoint?:unknown;keys?:{auth?:unknown;p256dh?:unknown}};if(typeof sub.endpoint!=='string')throw new Error();const u=new URL(sub.endpoint),h=u.hostname;
    const known=h==='fcm.googleapis.com'||h==='updates.push.services.mozilla.com'||h==='web.push.apple.com'||h.endsWith('.notify.windows.com');
    if(!known||u.protocol!=='https:'||u.port||u.username||u.password||u.hash||u.pathname==='/'||sub.endpoint.length>2000)throw new Error();
    const auth=sub.keys?.auth,p256dh=sub.keys?.p256dh,bytes=(v:string)=>Uint8Array.from(atob(v.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
    if(typeof auth!=='string'||typeof p256dh!=='string'||!/^[A-Za-z0-9_-]{22}$/.test(auth)||!/^[A-Za-z0-9_-]{87}$/.test(p256dh)||bytes(auth).length!==16||bytes(p256dh).length!==65||bytes(p256dh)[0]!==4)throw new Error();return {endpoint:sub.endpoint,keys:{auth,p256dh}};
  }catch{throw new Fault('Subscrição inválida.');}
}
async function codes(a:AuthEnv,who:string,more:Partial<CredRow>={},session?:string){
  const c=a.vault.creds.get(who);if(!c)throw stale();const list=Array.from({length:10},()=>{const t=secret().toLowerCase();return `${t.slice(0,5)}-${t.slice(5,10)}`;});const recovery=await Promise.all(list.map(digest));
  if(a.vault.creds.get(who)!==c||session&&!a.vault.sessions.has(session))throw stale();a.vault.creds.patch(who,{...more,recovery});return {codes:list};
}

export type AuthOps = typeof authOps; export type AuthName = keyof AuthOps;
export type AuthIn<K extends AuthName> = Parameters<AuthOps[K]['run']>[1]; export type AuthOut<K extends AuthName> = Awaited<ReturnType<AuthOps[K]['run']>>;
export async function authCall(a: AuthEnv, name: string, input: unknown): Promise<unknown> { const o = Object.hasOwn(authOps, name) ? (authOps as unknown as Record<string, { check: Check<unknown>; run(a: AuthEnv, i: unknown): Promise<unknown> }>)[name] : undefined; if (!o) throw new Fault('Alguma coisa não bateu certo. Atualiza a página.', 'nada'); if(a.x.env.adultBetaOnly&&['matchContacts','pushOn'].includes(name)){const s=await sessionOf(a.vault,a.tokens[0],a.x.now),u=s&&a.x.db.users.get(s.user);if(u&&!(age(u.birth,a.x.now)>=18))throw new Fault('A beta inicial é reservada a pessoas com 18 anos ou mais.','proibido');} return o.run(a, o.check(input ?? {}, 'pedido')); }
/** Entrada por Google ou Apple, já confirmada por quem chama. */
export async function external(a: AuthEnv, provider: string, sub: string, email: string | undefined, name: string | undefined) {
  if(typeof sub!=='string'||!sub||sub.length>255)throw new Fault('Não deu para confirmar a conta.','proibido');const key = `${provider}:${sub}`, known = a.vault.creds.by('ext', key)[0]; if (known) return gate(a, known.id); const same = email ? a.vault.creds.by('email', email)[0] : undefined; if (same?.emailOk) { a.vault.creds.patch(same.id, { ext: [...same.ext, key] }); return gate(a, same.id); }
  const f = token(18); a.vault.codes.put({ id: `ext:${await digest(f)}`, hash: '', until: a.x.now + 30 * MIN, tries: 0, data: JSON.stringify({ ext: key, email }) }); return { register: f, name };
}
export function sweepVault(v: Vault, now: number) { for (const c of v.codes.all()) if (c.until < now) v.codes.del(c.id); for (const s of v.sessions.all()) if (!sessionValid(s,now)) removeSessions(v,[s.id]); }
