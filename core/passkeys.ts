import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from '@simplewebauthn/server';
import { credentialVersion, digest, sessionValid, token, type AuthEnv } from './auth';
import { Fault } from './schema';
import { MIN } from './text';

const parse=(v:string)=>{try{const body=JSON.parse(v);if(!body||typeof body!=='object'||typeof body.id!=='string')throw new Error();return body;}catch{throw new Fault('Resposta da chave inválida.');}};
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)), un = (s: string) => Uint8Array.from(atob(s), (k) => k.charCodeAt(0)), host = (a: AuthEnv) => new URL(a.origin).hostname;
/** A prova pertence à versão anterior às operações assíncronas. Nunca atualizar
 * a versão do desafio depois de alterar palavra-passe/contacto ou revogar a sessão. */
function bindingValid(a:AuthEnv,user:string,session:string,expectedVersion:number) {
  const s=a.vault.sessions.get(session),c=a.vault.creds.get(user);
  return !!s&&s.user===user&&sessionValid(s,a.x.now)&&!!c&&credentialVersion(c)===expectedVersion;
}
const bindingExpired=()=>new Fault('O pedido passou do prazo. Tenta outra vez.','proibido');
export async function addStart(a: AuthEnv, user: string, handle: string, name: string, session: string, expectedVersion:number) {
  if(!bindingValid(a,user,session,expectedVersion))throw bindingExpired();
  const o = await generateRegistrationOptions({ rpName: a.site, rpID: host(a), userName: handle, userDisplayName: name, userID: new TextEncoder().encode(user), excludeCredentials: a.vault.passkeys.by('user', user).map((p) => ({ id: p.id })), authenticatorSelection: { residentKey: 'required', userVerification: 'required' } });
  if(!bindingValid(a,user,session,expectedVersion))throw bindingExpired();
  a.vault.codes.put({ id: `chave:reg:${session}`, hash: '', until: a.x.now + 10 * MIN, tries: 0, data: `${user}:${o.challenge}`, ownerVersion:expectedVersion }); return o;
}
export async function add(a: AuthEnv, user: string, response: string, name: string, session: string, expectedVersion:number) {
  const k = `chave:reg:${session}`, r = a.vault.codes.get(k); if (!r || r.until <= a.x.now || !r.data?.startsWith(`${user}:`) || r.ownerVersion!==expectedVersion || !bindingValid(a,user,session,expectedVersion)) throw bindingExpired(); a.vault.codes.del(k);
  const v = await verifyRegistrationResponse({ response: parse(response), expectedChallenge: r.data!.slice(user.length+1), expectedOrigin: a.origin, expectedRPID: host(a), requireUserVerification: true }).catch(() => undefined); if (!v?.verified) throw new Fault('Não deu para confirmar esta chave de acesso.');
  const c = v.registrationInfo!.credential; if (!bindingValid(a,user,session,expectedVersion) || a.vault.passkeys.has(c.id)) throw new Fault('Esta chave já existe ou a sessão terminou.','proibido'); a.vault.passkeys.put({ id: c.id, user, key: b64(c.publicKey), counter: c.counter, ...(c.transports && { transports: c.transports as string[] }), name, at: a.x.now });
}
export async function loginStart(a: AuthEnv) { const options = await generateAuthenticationOptions({ rpID: host(a), userVerification: 'required' }), flow = token(18); a.vault.codes.put({ id: `chave:${await digest(flow)}`, hash: '', until: a.x.now + 10 * MIN, tries: 0, data: options.challenge }); return { flow, options }; }
export async function login(a: AuthEnv, flow: string, response: string): Promise<{user:string;version:number}> {
  const k = `chave:${await digest(flow)}`, r = a.vault.codes.get(k), body = parse(response), p = a.vault.passkeys.get(String(body.id)); if (!r || r.until <= a.x.now) throw new Fault('O pedido passou do prazo. Tenta outra vez.'); a.vault.codes.del(k); if (!p) throw new Fault('Esta chave de acesso não está associada a nenhuma conta.', 'proibido');
  const version=credentialVersion(a.vault.creds.get(p.user));const v = await verifyAuthenticationResponse({ response: body, expectedChallenge: r.data!, expectedOrigin: a.origin, expectedRPID: host(a), requireUserVerification: true, credential: { id: p.id, publicKey: un(p.key), counter: p.counter } }).catch(() => undefined); if (!v?.verified) throw new Fault('Não deu para confirmar esta chave de acesso.', 'proibido');
  if (a.vault.passkeys.get(p.id)!==p || !a.vault.creds.has(p.user)||credentialVersion(a.vault.creds.get(p.user))!==version) throw new Fault('A chave deixou de estar disponível.','proibido');a.vault.passkeys.patch(p.id, { counter: v.authenticationInfo.newCounter }); return {user:p.user,version};
}
