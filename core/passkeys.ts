import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from '@simplewebauthn/server';
import { digest, token, type AuthEnv } from './auth';
import { Fault } from './schema';
import { MIN } from './text';

const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)), un = (s: string) => Uint8Array.from(atob(s), (k) => k.charCodeAt(0)), host = (a: AuthEnv) => new URL(a.origin).hostname;
export async function addStart(a: AuthEnv, user: string, handle: string, name: string) {
  const o = await generateRegistrationOptions({ rpName: a.site, rpID: host(a), userName: handle, userDisplayName: name, userID: new TextEncoder().encode(user), excludeCredentials: a.vault.passkeys.by('user', user).map((p) => ({ id: p.id })), authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' } });
  a.vault.codes.put({ id: `chave:${user}`, hash: '', until: a.x.now + 10 * MIN, tries: 0, data: o.challenge }); return o;
}
export async function add(a: AuthEnv, user: string, response: string, name: string) {
  const k = `chave:${user}`, r = a.vault.codes.get(k); if (!r || r.until < a.x.now) throw new Fault('O pedido passou do prazo. Tenta outra vez.'); a.vault.codes.del(k);
  const v = await verifyRegistrationResponse({ response: JSON.parse(response), expectedChallenge: r.data!, expectedOrigin: a.origin, expectedRPID: host(a), requireUserVerification: false }).catch(() => undefined); if (!v?.verified) throw new Fault('Não deu para confirmar esta chave de acesso.');
  const c = v.registrationInfo!.credential; a.vault.passkeys.put({ id: c.id, user, key: b64(c.publicKey), counter: c.counter, ...(c.transports && { transports: c.transports as string[] }), name, at: a.x.now });
}
export async function loginStart(a: AuthEnv) { const options = await generateAuthenticationOptions({ rpID: host(a), userVerification: 'preferred' }), flow = token(18); a.vault.codes.put({ id: `chave:${await digest(flow)}`, hash: '', until: a.x.now + 10 * MIN, tries: 0, data: options.challenge }); return { flow, options }; }
export async function login(a: AuthEnv, flow: string, response: string): Promise<string> {
  const k = `chave:${await digest(flow)}`, r = a.vault.codes.get(k), body = JSON.parse(response), p = a.vault.passkeys.get(String(body.id)); if (!r || r.until < a.x.now) throw new Fault('O pedido passou do prazo. Tenta outra vez.'); a.vault.codes.del(k); if (!p) throw new Fault('Esta chave de acesso não está associada a nenhuma conta.', 'proibido');
  const v = await verifyAuthenticationResponse({ response: body, expectedChallenge: r.data!, expectedOrigin: a.origin, expectedRPID: host(a), requireUserVerification: false, credential: { id: p.id, publicKey: un(p.key), counter: p.counter } }).catch(() => undefined); if (!v?.verified) throw new Fault('Não deu para confirmar esta chave de acesso.', 'proibido');
  a.vault.passkeys.patch(p.id, { counter: v.authenticationInfo.newCounter }); return p.user;
}
