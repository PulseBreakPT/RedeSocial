import type { UserRow } from './types';
// Entrar, sair e provar quem se é. Corre igual no servidor e na demonstração: muda só quem guarda e quem entrega os códigos.
import type { Ctx } from './ctx';
import { addOutside, openReport, outsideState, REASONS } from './mod';
import { createUser, eraseUser, handleFree } from './people';
import { active, age, allows, blocked, minor, person } from './ctx';
import { halt } from './site';
import { Fault, bool, id, list, none, obj, one, opt, raw, text, type Check } from './schema';
import { Table, type Wrote } from './store';
import { tellTerms, TERMS } from './terms';
import { DAY, fold, HOUR, MIN } from './text';

export interface CredRow { id: string; email?: string; emailOk?: boolean; phone?: string; phoneOk?: boolean; hash?: string; totp?: string; totpOn?: boolean; step?: number; recovery: string[]; failed: number; locked?: number; ext: string[] }
export interface SessionRow { id: string; user: string; at: number; seen: number; ua: string; ip: string; staffProof?: true }
export interface CodeRow { id: string; hash: string; until: number; tries: number; data?: string }
export interface PasskeyRow { id: string; user: string; key: string; counter: number; transports?: string[]; name: string; at: number }
export interface PushRow { id: string; user: string; session: string; sub: string }
export const createVault = (wrote: Wrote = () => {}) => ({
  creds: new Table<CredRow, 'email' | 'phone' | 'ext'>('s_creds', { email: (r) => r.email, phone: (r) => r.phone, ext: (r) => r.ext }, wrote),
  sessions: new Table<SessionRow, 'user'>('s_sessions', { user: (r) => r.user }, wrote), codes: new Table<CodeRow>('s_codes', {} as never, wrote),
  passkeys: new Table<PasskeyRow, 'user'>('s_passkeys', { user: (r) => r.user }, wrote), push: new Table<PushRow, 'user'>('s_push', { user: (r) => r.user }, wrote), kv: new Table<{ id: string; value: string }>('s_kv', {} as never, wrote),
});
export type Vault = ReturnType<typeof createVault>;
export interface Methods { server: boolean; email: boolean; sms: boolean; google: boolean; apple: boolean; passkeys: boolean; push?: string; ai: boolean; ice: { urls: string | string[]; username?: string; credential?: string }[]; maxUpload: number }
export interface AuthEnv {
  x: Ctx; vault: Vault; methods: Methods; tokens: string[]; set(tokens: string[]): void; ua: string; ip: string; origin: string; site: string; admin?: string; allowFirstAdmin?: boolean;
  hash(p: string): Promise<string>; verify(p: string, h: string): Promise<boolean>; deliver(to: string, subject: string, body: string): Promise<void>; hit(key: string, max: number, per: number): void; closed(sessions: string[]): void;
  passkeys(): Promise<typeof import('./passkeys')>;
}

const enc = new TextEncoder(), hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((k) => k.toString(16).padStart(2, '0')).join('');
export const digest = async (t: string) => hex(await crypto.subtle.digest('SHA-256', enc.encode(t)));
export const token = (n = 32) => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const digits = () => { const a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0]! >= 4_294_000_000); return String(a[0]! % 1_000_000).padStart(6, '0'); };

// ---------- códigos de aplicação (TOTP, RFC 6238) ----------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const secret = () => [...crypto.getRandomValues(new Uint8Array(32))].map((b) => B32[b % 32]).join('');
export async function totp(key: string, step: number) {
  let bits = ''; for (const k of key) bits += B32.indexOf(k).toString(2).padStart(5, '0'); const raw = new Uint8Array(Math.floor(bits.length / 8)).map((_, i) => parseInt(bits.slice(i * 8, i * 8 + 8), 2)), msg = new DataView(new ArrayBuffer(8)); msg.setBigUint64(0, BigInt(step));
  const k = await crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']), h = new DataView(await crypto.subtle.sign('HMAC', k, msg.buffer)), o = h.getUint8(19) & 15; return String((h.getUint32(o) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
async function second(a: AuthEnv, c: CredRow, code: string): Promise<boolean> {
  const clean = code.replace(/\s/g, ''), now = Math.floor(a.x.now / 30000);
  if (/^\d{6}$/.test(clean)) { for (const s of [now, now - 1, now + 1]) if (s > (c.step ?? 0) && await totp(c.totp!, s) === clean) { a.vault.creds.patch(c.id, { step: s }); return true; } return false; }
  const h = await digest(clean.toLowerCase()); if (!c.recovery.includes(h)) return false; a.vault.creds.patch(c.id, { recovery: c.recovery.filter((r) => r !== h) }); return true;
}

export const cleanEmail = (e: string) => { const v = e.trim().toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) || v.length > 200) throw new Fault('Esse email não parece estar certo. Vê se falta alguma coisa.'); return v; };
export const cleanPhone = (p: string) => { let v = p.replace(/[\s().-]/g, ''); if (/^9\d{8}$/.test(v)) v = `+351${v}`; if (v.startsWith('00')) v = `+${v.slice(2)}`; if (!/^\+[1-9]\d{7,14}$/.test(v)) throw new Fault('Escreve o número com o indicativo do país, por exemplo +351 912 345 678.'); return v; };
const contact = (t: string) => (t.includes('@') && t.trim().indexOf('@') > 0 ? { email: cleanEmail(t) } : /^[+\d\s().-]{9,}$/.test(t.trim()) ? { phone: cleanPhone(t) } : undefined);
const COMMON = new Set(['password', '12345678', '123456789', '1234567890', 'qwertyui', 'qwerty123', 'iloveyou', 'benfica1', 'portugal', 'password1', '11111111', '00000000', 'abcd1234', 'sporting', 'fcporto1']);
const strong = (p: string, handle: string) => { if (p.length < 8) throw new Fault('A palavra-passe precisa de pelo menos 8 caracteres.'); if (COMMON.has(p.toLowerCase()) || fold(p) === handle) throw new Fault('Essa palavra-passe adivinha-se num instante. Escolhe outra.'); };

const find = (a: AuthEnv, who: string): CredRow | undefined => { const k = contact(who); if (k?.email) return a.vault.creds.by('email', k.email)[0]; if (k?.phone) return a.vault.creds.by('phone', k.phone)[0]; const u = a.x.db.users.by('handle', who.trim().toLowerCase().replace(/^@/, ''))[0]; return u && a.vault.creds.get(u.id); };
export async function sessionOf(vault: Vault, t: string | undefined, now: number) { if (!t) return; const s = vault.sessions.get(await digest(t)); if (!s) return; if (s.seen < now - 90 * DAY) { vault.sessions.del(s.id); return; } return s; }
/** Tira tudo o que dá acesso a uma conta. Devolve as sessões que fechou. */
export function purge(vault: Vault, user: string) { const out = vault.sessions.by('user', user).map((k) => k.id); out.forEach((o) => vault.sessions.del(o)); vault.passkeys.by('user', user).forEach((p) => vault.passkeys.del(p.id)); vault.push.by('user', user).forEach((p) => vault.push.del(p.id)); vault.creds.del(user); return out; }
/** Termina as sessões sem mexer na conta. */
export function closeSessions(vault: Vault, user: string) { const out = vault.sessions.by('user', user).map((k) => k.id); out.forEach((o) => vault.sessions.del(o)); vault.push.by('user', user).forEach((p) => vault.push.del(p.id)); return out; }
export const accessOf = (vault: Vault, user: string) => ({ sessions: vault.sessions.by('user', user).length, two: !!vault.creds.get(user)?.totpOn || vault.passkeys.count('user', user) > 0 });
// A instalação real só atribui o primeiro administrador ao contacto configurado e comprovado.
function bootstrapAdmin(a:AuthEnv,user:string) { const u=a.x.db.users.get(user),c=a.vault.creds.get(user); if(!a.admin||!u||!c||age(u.birth,a.x.now)<18||a.x.db.users.all().some(k=>k.role==='admin')) return; if((c.emailOk && c.email===a.admin)||(c.phoneOk && c.phone===a.admin)) a.x.db.users.patch(u.id,{role:'admin'}); }
export async function open(a: AuthEnv, user: string, staffProof=false) {
  const u = a.x.db.users.get(user); if (!u) throw new Fault('Esta conta já não existe.', 'nada'); if (u.status === 'desativada') a.x.db.users.patch(user, { status: 'ativa' });
  const c = a.vault.creds.get(user), known = a.vault.sessions.by('user', user), t = token(), others: string[] = []; for (const o of a.tokens) { const s = await sessionOf(a.vault, o, a.x.now); if (s && s.user !== user) others.push(o); else if (s) a.vault.sessions.del(s.id); }
  a.vault.sessions.put({ id: await digest(t), user, at: a.x.now, seen: a.x.now, ua: a.ua.slice(0, 200), ip: a.ip, ...(staffProof && {staffProof:true as const}) }); a.set([t, ...others].slice(0, 6));
  if (c?.email && c.emailOk && a.methods.email && known.length && !known.some((s) => s.ua === a.ua.slice(0, 200))) void a.deliver(c.email, `Nova entrada na tua conta ${a.site}`, `Entraram na tua conta @${u.handle} num dispositivo novo: ${device(a.ua)}.\n\nSe não foste tu, muda a palavra-passe e termina as outras sessões em ${a.origin}/definicoes/seguranca`).catch(() => {});
  return { ok: true as const, user };
}
export const device = (ua: string) => { const b = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Navegador', o = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac OS/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : ''; return o ? `${b} em ${o}` : b; };
async function gate(a: AuthEnv, user: string) { const c = a.vault.creds.get(user); if (!c?.totpOn) return open(a, user); const f = token(18); a.vault.codes.put({ id: `2p:${await digest(f)}`, hash: '', until: a.x.now + 10 * MIN, tries: 0, data: user }); return { need: 'codigo' as const, flow: f }; }

async function issue(a: AuthEnv, purpose: string, to: string, subject: string, line: string, data?: string) { const code = digits(); a.vault.codes.put({ id: `${purpose}:${to}`, hash: await digest(`${purpose}:${to}:${code}`), until: a.x.now + 10 * MIN, tries: 0, ...(data && { data }) }); await a.deliver(to, `${code} é o teu código ${a.site}`, `${line}\n\nCódigo: ${code}\n\nVale durante 10 minutos. Nunca o partilhes: ninguém da equipa te vai pedir este código.${subject ? `\n\n${subject}` : ''}`); }
async function redeem(a: AuthEnv, purpose: string, to: string, code: string) { const k = `${purpose}:${to}`, r = a.vault.codes.get(k); if (!r || r.until < a.x.now || r.tries >= 5) { if (r) a.vault.codes.del(k); throw new Fault('Este código já não é válido. Pede outro.'); } if (r.hash !== await digest(`${k}:${code.replace(/\s/g, '')}`)) { a.vault.codes.patch(k, { tries: r.tries + 1 }); throw new Fault('O código não está certo.'); } a.vault.codes.del(k); return r; }
const can = (a: AuthEnv, k: { email?: string | undefined; phone?: string | undefined }) => { if (k.phone ? !a.methods.sms : !a.methods.email) throw new Fault(k.phone ? 'Ainda não conseguimos enviar SMS a partir daqui.' : 'Ainda não conseguimos enviar emails a partir daqui.', 'nada'); };

const me = async (a: AuthEnv) => { const s = await sessionOf(a.vault, a.tokens[0], a.x.now); if (!s || !a.x.db.users.has(s.user)) throw new Fault('Entra na tua conta para continuares.', 'entrar'); return { s, c: a.vault.creds.get(s.user) ?? a.vault.creds.put({ id: s.user, recovery: [], failed: 0, ext: [] }), u: a.x.db.users.get(s.user)! }; };
function staffAuthChange(a: AuthEnv,s:SessionRow,u:UserRow) { if(u.role==='pessoa'||!a.methods.server) return; if(accessOf(a.vault,u.id).two && !s.staffProof) throw new Fault('Volta a entrar com a autenticação reforçada antes de alterar os fatores de segurança.','proibido'); if(a.x.now-s.at>15*MIN) throw new Fault('Volta a entrar antes de alterar a proteção da equipa.','proibido'); }
/** Mudanças sensíveis pedem a palavra-passe outra vez, para um telemóvel esquecido em cima da mesa não chegar. */
async function prove(a: AuthEnv, c: CredRow, s: SessionRow, proof?: string) { if (!c.hash) { if (a.methods.server && a.x.now - s.at > 15 * MIN) throw new Fault('Por segurança, sai e volta a entrar antes de fazeres isto.', 'proibido'); return; } a.hit(`prova:${c.id}`, 8, 15 * MIN); if (!proof || !await a.verify(proof, c.hash)) throw new Fault('A palavra-passe não está certa.', 'proibido'); }

const op = <I, O>(check: Check<I>, run: (a: AuthEnv, i: I) => Promise<O>) => ({ check, run });
const codeKey = (code: string) => digest(`denuncia:${code.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/(.{4})(?=.)/g, '$1-')}`);
export const authOps = {
  state: op(none, async (a) => { const list = []; for (const t of a.tokens) { const s = await sessionOf(a.vault, t, a.x.now), u = s && a.x.db.users.get(s.user); if (s && u) list.push({ ...person({ ...a.x, me: u.id }, u), current: t === a.tokens[0] }); } const s = await sessionOf(a.vault, a.tokens[0], a.x.now); if (s && a.x.now - s.seen > HOUR) a.vault.sessions.patch(s.id, { seen: a.x.now, ip: a.ip }); if (s) tellTerms(a.x, s.user); return { me: s && a.x.db.users.has(s.user) ? s.user : undefined, accounts: list, methods: a.methods }; }),
  /** Denunciar sem conta. O código de acompanhamento só aparece aqui: guarda-se apenas a sua impressão. */
  denounce: op(obj({ link: text(600, 3), reason: one(...REASONS), note: text(2000, 20), name: opt(text(80, 2)), email: opt(text(200, 3)), good: bool }), async (a, i) => {
    a.hit(`denuncia:${a.ip}`, 6, HOUR); if (!i.good) throw new Fault('Confirma que o que escreveste é verdade, tanto quanto sabes.'); const email = i.email && cleanEmail(i.email), code = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b, k) => `${k && k % 4 === 0 ? '-' : ''}${'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]}`).join('');
    openReport(a.x, { link: i.link, reason: i.reason, note: i.note, name: i.name, email, origin: a.origin, code: await digest(`denuncia:${code}`) });
    if (email) a.x.env.write?.(email, 'Recebemos a tua denúncia', `Uma pessoa da equipa vai analisá-la e respondemos-te para este email.\n\nPara veres em que pé está: ${a.origin}/denunciar\nCódigo: ${code}`); return { code };
  }),
  denounced: op(obj({ code: text(20, 12) }), async (a, i) => { a.hit(`denunciado:${a.ip}`, 30, 10 * MIN); return outsideState(a.x, await codeKey(i.code)); }),
  denounceMore: op(obj({ code: text(20, 12), text: text(1000, 10) }), async (a, i) => { a.hit(`denunciado:${a.ip}`, 30, 10 * MIN); addOutside(a.x, await codeKey(i.code), i.text); return { ok: true }; }),
  /** Diz logo se o nome de utilizador está livre e propõe outros parecidos. */
  tryHandle: op(obj({ handle: text(20) }), async (a, i) => { a.hit(`nome:${a.ip}`, 90, 10 * MIN); const free = (h: string) => { try { handleFree(a.x, h); return true; } catch { return false; } }, h = i.handle.toLowerCase(); if (free(h)) return { free: true, ideas: [] as string[] }; const base = h.replace(/[^a-z0-9_.]/g, '').slice(0, 16), year = new Date(a.x.now).getFullYear() % 100; return { free: false, ideas: base.length < 2 ? [] : [`${base}.pt`, `${base}_`, `o.${base}`, `${base}${year}`, `${base}2`, `${base}3`].filter(free).slice(0, 3) }; }),
  register: op(obj({ name: text(60, 2), handle: text(20, 3), birth: text(10, 10), contact: opt(text(200)), password: opt(raw(200)), tone: opt((v) => Number(v) % 6), flow: opt(text(60)) }), async (a, i) => {
    a.hit(`registo:${a.ip}`, 8, HOUR); halt(a.x, 'contas'); let k = i.contact ? contact(i.contact) : undefined, ext: string[] = [], ok = false;
    if (i.flow) { const r = a.vault.codes.get(`ext:${await digest(i.flow)}`); if (!r?.data || r.until < a.x.now) throw new Fault('O pedido passou do prazo. Volta a entrar da mesma maneira.'); const d = JSON.parse(r.data) as { ext: string; email?: string }; ext = [d.ext]; if (d.email) { k = { email: d.email }; ok = true; } a.vault.codes.del(r.id); } else if (a.methods.server) { if (!k) throw new Fault('Escreve o teu email ou número de telemóvel.'); if (!i.password) throw new Fault('Escolhe uma palavra-passe.'); }
    if (i.password) strong(i.password, i.handle.toLowerCase()); if (k?.email && a.vault.creds.by('email', k.email).length) { const old = a.vault.creds.by('email', k.email)[0]!; if (ok && !old.emailOk) a.vault.creds.patch(old.id, { email: undefined }); else throw new Fault('Já há uma conta com este email. Entra ou recupera a palavra-passe.', 'conflito'); } if (k?.phone && a.vault.creds.by('phone', k.phone).length) throw new Fault('Já há uma conta com este número. Entra ou recupera a palavra-passe.', 'conflito');
    const first = !a.vault.creds.size && (!a.methods.server || a.allowFirstAdmin===true), hash = i.password ? await a.hash(i.password) : undefined, u = createUser(a.x, { name: i.name, handle: i.handle, birth: i.birth, ...(i.tone !== undefined && { tone: i.tone }) }); a.x.db.users.patch(u.id, { terms: { v: TERMS, at: a.x.now } });
    a.vault.creds.put({ id: u.id, recovery: [], failed: 0, ext, ...k, ...(ok && { emailOk: true }), ...(hash && { hash }) }); if (first && !a.admin && age(u.birth,a.x.now)>=18) a.x.db.users.patch(u.id,{role:'admin'}); else bootstrapAdmin(a,u.id);
    if (k?.email && !ok && a.methods.email) void issue(a, 'contacto', k.email, '', 'Confirma o teu email para poderes recuperar a conta.', u.id).catch(() => {}); return open(a, u.id);
  }),
  login: op(obj({ who: text(200, 1), password: raw(200) }), async (a, i) => {
    a.hit(`entrar:${a.ip}`, 20, 10 * MIN); const c = find(a, i.who), wrong = () => new Fault('O nome ou a palavra-passe não estão certos.', 'proibido'); if (!c?.hash) { await a.verify(i.password, await a.hash('igual tempo de resposta')); throw wrong(); } if ((c.locked ?? 0) > a.x.now) throw new Fault('Foram muitas tentativas seguidas. Espera uns minutinhos ou recupera a palavra-passe.', 'limite');
    if (!await a.verify(i.password, c.hash)) { const failed = c.failed + 1; a.vault.creds.patch(c.id, { failed: failed >= 8 ? 0 : failed, ...(failed >= 8 && { locked: a.x.now + 15 * MIN }) }); throw wrong(); } a.vault.creds.patch(c.id, { failed: 0 }); return gate(a, c.id);
  }),
  second: op(obj({ flow: text(60), code: text(20) }), async (a, i) => { a.hit(`2p:${a.ip}`, 20, 10 * MIN); const k = `2p:${await digest(i.flow)}`, r = a.vault.codes.get(k), c = r?.data ? a.vault.creds.get(r.data) : undefined; if (!r || !c || r.until < a.x.now || r.tries >= 5) throw new Fault('O pedido passou do prazo. Entra outra vez.'); if (!await second(a, c, i.code)) { a.vault.codes.patch(k, { tries: r.tries + 1 }); throw new Fault('O código não está certo.'); } a.vault.codes.del(k); return open(a, c.id, true); }),
  /** Responde sempre o mesmo, exista ou não a conta, para ninguém descobrir quem cá está. */
  sendCode: op(obj({ to: text(200, 3), why: (v) => (v === 'recuperar' ? 'recuperar' : 'entrar') as 'recuperar' | 'entrar' }), async (a, i) => { const k = contact(i.to); if (!k) throw new Fault('Escreve o email ou o número de telemóvel da conta.'); can(a, k); const to = (k.email ?? k.phone)!; a.hit(`codigo:${a.ip}`, 10, HOUR); a.hit(`codigo:${to}`, 4, 15 * MIN); const c = find(a, to); if (c) await issue(a, i.why, to, '', i.why === 'entrar' ? 'Usa este código para entrares.' : 'Usa este código para escolheres uma palavra-passe nova.', c.id); return { to }; }),
  loginCode: op(obj({ to: text(200, 3), code: text(10, 6) }), async (a, i) => { a.hit(`usar:${a.ip}`, 20, 10 * MIN); const k = contact(i.to), r = await redeem(a, 'entrar', (k?.email ?? k?.phone)!, i.code); a.vault.creds.patch(r.data!, k?.email ? { emailOk: true } : { phoneOk: true }); bootstrapAdmin(a,r.data!); return gate(a, r.data!); }),
  reset: op(obj({ to: text(200, 3), code: text(10, 6), password: raw(200) }), async (a, i) => { a.hit(`usar:${a.ip}`, 20, 10 * MIN); const k = contact(i.to), to = (k?.email ?? k?.phone)!; strong(i.password, ''); const r = await redeem(a, 'recuperar', to, i.code), all = a.vault.sessions.by('user', r.data!).map((s) => s.id); all.forEach((s) => a.vault.sessions.del(s)); a.closed(all); a.vault.creds.patch(r.data!, { hash: await a.hash(i.password), failed: 0, locked: undefined, ...(k?.email ? { emailOk: true } : { phoneOk: true }) }); return gate(a, r.data!); }),

  switchTo: op(obj({ user: id }), async (a, i) => { for (const t of a.tokens) if ((await sessionOf(a.vault, t, a.x.now))?.user === i.user) { a.set([t, ...a.tokens.filter((o) => o !== t)]); return { ok: true }; } throw new Fault('Entra outra vez nessa conta.', 'entrar'); }),
  logout: op(obj({ all: opt(bool) }), async (a, i) => { const out = i.all ? a.tokens : a.tokens.slice(0, 1), ids = []; for (const t of out) { const h = await digest(t); ids.push(h); a.vault.sessions.del(h); for (const p of a.vault.push.all()) if (p.session === h) a.vault.push.del(p.id); } a.closed(ids); a.set(i.all ? [] : a.tokens.slice(1)); return { ok: true }; }),
  security: op(none, async (a) => { const { s, c } = await me(a), hide = (e?: string) => e && (e.includes('@') ? e.replace(/^(.{2}).*(@.*)$/, '$1…$2') : `${e.slice(0, 4)} … ${e.slice(-3)}`); return { password: !!c.hash, email: hide(c.email), emailOk: !!c.emailOk, phone: hide(c.phone), phoneOk: !!c.phoneOk, totp: !!c.totpOn, recovery: c.recovery.length, google: c.ext.some((e) => e.startsWith('google:')), apple: c.ext.some((e) => e.startsWith('apple:')), passkeys: a.vault.passkeys.by('user', c.id).map((p) => ({ id: p.id, name: p.name, at: p.at })), sessions: a.vault.sessions.by('user', c.id).sort((m, n) => n.seen - m.seen).map((k) => ({ id: k.id, device: device(k.ua), ip: k.ip, at: k.at, seen: k.seen, current: k.id === s.id })) }; }),
  revoke: op(obj({ session: opt(id) }), async (a, i) => { const { s } = await me(a), out = a.vault.sessions.by('user', s.user).filter((k) => (i.session ? k.id === i.session : k.id !== s.id)).map((k) => k.id); for (const o of out) { a.vault.sessions.del(o); for (const p of a.vault.push.all()) if (p.session === o) a.vault.push.del(p.id); } a.closed(out); return { n: out.length }; }),
  setPassword: op(obj({ old: opt(raw(200)), password: raw(200) }), async (a, i) => { const { s, c, u } = await me(a); await prove(a, c, s, i.old); strong(i.password, u.handle); a.vault.creds.patch(c.id, { hash: await a.hash(i.password) }); const out = a.vault.sessions.by('user', c.id).filter((k) => k.id !== s.id).map((k) => k.id); out.forEach((o) => a.vault.sessions.del(o)); a.closed(out); return { ok: true }; }),
  /** Confirma a palavra-passe sem mudar nada: abre as conversas trancadas. */
  confirm: op(obj({ proof: opt(raw(200)) }), async (a, i) => { const { s, c } = await me(a); await prove(a, c, s, i.proof); return { ok: true as const, has: !!c.hash }; }),
  /** Quem, da agenda desta pessoa, já cá está. Os contactos servem só para esta comparação e não são guardados. */
  matchContacts: op(obj({ contacts: list(text(200), 1000) }), async (a, i) => {
    const { s } = await me(a), x = { ...a.x, me: s.user }; a.hit(`agenda:${s.user}`, 5, HOUR); const out = new Set<string>();
    for (const t of i.contacts) { let c: CredRow | undefined; try { const k = contact(t); c = k && find(a, t); if (!c || !(k!.email ? c.emailOk : c.phoneOk)) continue; } catch { continue; } const u = a.x.db.users.get(c.id); if (u && u.id !== s.user && active(x, u) && !blocked(x, s.user, u.id) && !minor(x, u) && allows(x, u.id, u.settings.pedidos)) out.add(u.id); }
    return [...out].map((k) => person(x, k));
  }),
  contactStart: op(obj({ to: text(200, 3), proof: opt(raw(200)) }), async (a, i) => { const { s, c } = await me(a), k = contact(i.to); if (!k) throw new Fault('Escreve um email ou um número de telemóvel.'); can(a, k); await prove(a, c, s, i.proof); a.hit(`contacto:${c.id}`, 5, HOUR); const o = find(a, i.to); if (o && o.id !== c.id && (k.email ? o.emailOk : o.phoneOk)) throw new Fault('Esse contacto já pertence a outra conta.', 'conflito'); await issue(a, 'contacto', (k.email ?? k.phone)!, '', 'Confirma este contacto na tua conta.', c.id); return { to: (k.email ?? k.phone)! }; }),
  contactConfirm: op(obj({ to: text(200, 3), code: text(10, 6) }), async (a, i) => { const { c } = await me(a), k = contact(i.to)!, r = await redeem(a, 'contacto', (k.email ?? k.phone)!, i.code); if (r.data !== c.id) throw new Fault('Este código é de outra conta.', 'proibido'); const o = find(a, i.to); if (o && o.id !== c.id) a.vault.creds.patch(o.id, k.email ? { email: undefined } : { phone: undefined }); a.vault.creds.patch(c.id, k.email ? { email: k.email, emailOk: true } : { phone: k.phone, phoneOk: true }); bootstrapAdmin(a,c.id); return { ok: true }; }),
  totpStart: op(obj({ proof: opt(raw(200)) }), async (a, i) => { const { s, c, u } = await me(a); staffAuthChange(a,s,u); if (c.totpOn) throw new Fault('A verificação em dois passos já está ligada.'); await prove(a, c, s, i.proof); const key = secret(); a.vault.creds.patch(c.id, { totp: key }); return { key, uri: `otpauth://totp/${encodeURIComponent(`${a.site}:${u.handle}`)}?secret=${key}&issuer=${encodeURIComponent(a.site)}` }; }),
  totpOn: op(obj({ code: text(10, 6) }), async (a, i) => { const { c, s } = await me(a); if (!c.totp || c.totpOn) throw new Fault('Começa de novo.'); if (!await second(a, c, i.code)) throw new Fault('O código não está certo. Confirma a hora do telemóvel.'); a.vault.sessions.patch(s.id,{staffProof:true}); return codes(a, c.id, { totpOn: true }); }),
  recoveryCodes: op(obj({ proof: opt(raw(200)) }), async (a, i) => { const { s, c } = await me(a); if (!c.totpOn) throw new Fault('Liga primeiro a verificação em dois passos.'); await prove(a, c, s, i.proof); return codes(a, c.id); }),
  totpOff: op(obj({ proof: opt(raw(200)) }), async (a, i) => { const { s, c, u } = await me(a); staffAuthChange(a,s,u); if(u.role!=='pessoa' && a.methods.server && !a.vault.passkeys.count('user',c.id)) throw new Fault('A equipa deve manter uma forma de autenticação reforçada.','proibido'); await prove(a, c, s, i.proof); a.vault.creds.patch(c.id, { totp: undefined, totpOn: false, recovery: [], step: undefined }); return { ok: true }; }),

  passkeyLoginStart: op(none, async (a) => (await a.passkeys()).loginStart(a)),
  passkeyLogin: op(obj({ flow: text(60), response: raw(20000) }), async (a, i) => { a.hit(`chave:${a.ip}`, 30, 10 * MIN); return open(a, await (await a.passkeys()).login(a, i.flow, i.response), true); }),
  passkeyAddStart: op(none, async (a) => { const { c, u, s } = await me(a); staffAuthChange(a,s,u); return (await a.passkeys()).addStart(a, c.id, u.handle, u.name); }),
  passkeyAdd: op(obj({ response: raw(20000), name: opt(text(40)) }), async (a, i) => { const { c, u, s } = await me(a); staffAuthChange(a,s,u); await (await a.passkeys()).add(a, c.id, i.response, i.name || device(a.ua)); return { ok: true }; }),
  passkeyName: op(obj({ id: raw(1000), name: text(40, 1) }), async (a, i) => { const { c } = await me(a), p = a.vault.passkeys.get(i.id); if (p?.user !== c.id) throw new Fault('Esta chave não é tua.', 'proibido'); a.vault.passkeys.patch(p.id, { name: i.name }); return { ok: true }; }),
  passkeyRemove: op(obj({ id: raw(1000), proof: opt(raw(200)) }), async (a, i) => { const { s, c, u } = await me(a), p = a.vault.passkeys.get(i.id); staffAuthChange(a,s,u); if(u.role!=='pessoa' && a.methods.server && !c.totpOn && a.vault.passkeys.count('user',c.id)===1) throw new Fault('A equipa deve manter uma forma de autenticação reforçada.','proibido'); if (p?.user !== c.id) throw new Fault('Esta chave não é tua.', 'proibido'); if (!c.hash && !c.emailOk && !c.phoneOk && !c.ext.length && a.vault.passkeys.count('user', c.id) === 1) throw new Fault('É a tua única forma de entrar. Junta primeiro uma palavra-passe ou um email.'); await prove(a, c, s, i.proof); a.vault.passkeys.del(p.id); return { ok: true }; }),

  pushOn: op(obj({ sub: raw(4000) }), async (a, i) => { const { s, c } = await me(a); let e = ''; try { e = String((JSON.parse(i.sub) as { endpoint: string }).endpoint); } catch { /* tratado a seguir */ } if (!e.startsWith('https://')) throw new Fault('Subscrição inválida.'); a.vault.push.put({ id: await digest(e), user: c.id, session: s.id, sub: i.sub }); return { ok: true }; }),
  pushOff: op(obj({ endpoint: raw(2000) }), async (a, i) => { a.vault.push.del(await digest(i.endpoint)); return { ok: true }; }),
  deleteAccount: op(obj({ proof: opt(raw(200)), handle: text(20) }), async (a, i) => { const { s, c, u } = await me(a); if (i.handle.toLowerCase().replace(/^@/, '') !== u.handle) throw new Fault('Escreve o teu nome de utilizador para confirmar.'); await prove(a, c, s, i.proof); const out = purge(a.vault, c.id); eraseUser({ ...a.x, me: c.id }, c.id); a.closed(out); a.set(a.tokens.slice(1)); return { ok: true }; }),
};
async function codes(a: AuthEnv, who: string, more: Partial<CredRow> = {}) { const list = Array.from({ length: 10 }, () => { const t = secret().toLowerCase(); return `${t.slice(0, 5)}-${t.slice(5, 10)}`; }); a.vault.creds.patch(who, { ...more, recovery: await Promise.all(list.map(digest)) }); return { codes: list }; }
export type AuthOps = typeof authOps; export type AuthName = keyof AuthOps;
export type AuthIn<K extends AuthName> = Parameters<AuthOps[K]['run']>[1]; export type AuthOut<K extends AuthName> = Awaited<ReturnType<AuthOps[K]['run']>>;
export async function authCall(a: AuthEnv, name: string, input: unknown): Promise<unknown> { const o = Object.hasOwn(authOps, name) ? (authOps as unknown as Record<string, { check: Check<unknown>; run(a: AuthEnv, i: unknown): Promise<unknown> }>)[name] : undefined; if (!o) throw new Fault('Alguma coisa não bateu certo. Atualiza a página.', 'nada'); return o.run(a, o.check(input ?? {}, 'pedido')); }
/** Entrada por Google ou Apple, já confirmada por quem chama. */
export async function external(a: AuthEnv, provider: string, sub: string, email: string | undefined, name: string | undefined) {
  const key = `${provider}:${sub}`, known = a.vault.creds.by('ext', key)[0]; if (known) return gate(a, known.id); const same = email ? a.vault.creds.by('email', email)[0] : undefined; if (same?.emailOk) { a.vault.creds.patch(same.id, { ext: [...same.ext, key] }); return gate(a, same.id); }
  const f = token(18); a.vault.codes.put({ id: `ext:${await digest(f)}`, hash: '', until: a.x.now + 30 * MIN, tries: 0, data: JSON.stringify({ ext: key, email }) }); return { register: f, name };
}
export function sweepVault(v: Vault, now: number) { for (const c of v.codes.all()) if (c.until < now) v.codes.del(c.id); for (const s of v.sessions.all()) if (s.seen < now - 90 * DAY) v.sessions.del(s.id); }
