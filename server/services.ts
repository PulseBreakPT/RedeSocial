// Serviços de fora: email, SMS, avisos no telemóvel, IA, pagamentos e pré-visualização de ligações.
import Anthropic from '@anthropic-ai/sdk';
import { createHmac, createPrivateKey, randomBytes, scrypt, sign, timingSafeEqual } from 'node:crypto';
import { lookup } from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import { isIP } from 'node:net';
import nodemailer from 'nodemailer';
import * as webpush from 'web-push';
import type { Vault } from '../core/auth';
import type { LinkCard } from '../core/types';
import type { Config } from './config';

const N = 2 ** 15, derive = (p: string, salt: Buffer) => new Promise<Buffer>((ok, no) => scrypt(p.normalize('NFKC'), salt, 32, { N, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k))));
export const hash = async (p: string) => { const s = randomBytes(16); return `scrypt$${s.toString('base64')}$${(await derive(p, s)).toString('base64')}`; };
export const verify = async (p: string, h: string) => { const [, s, k] = h.split('$'); if (!s || !k) return false; const a = await derive(p, Buffer.from(s, 'base64')), b = Buffer.from(k, 'base64'); return a.length === b.length && timingSafeEqual(a, b); };

export function deliverer(cfg: Config) {
  const mail = cfg.smtp ? nodemailer.createTransport(cfg.smtp) : undefined;
  return async (to: string, subject: string, body: string) => {
    if (to.includes('@')) { if (!mail) throw new Error('sem email'); await mail.sendMail({ from: cfg.from || `${cfg.site} <nao-responder@${new URL(cfg.url).hostname}>`, to, subject, text: body }); return; }
    const t = cfg.twilio; if (!t) throw new Error('sem sms'); const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${t.sid}/Messages.json`, { method: 'POST', headers: { authorization: `Basic ${Buffer.from(`${t.sid}:${t.token}`).toString('base64')}` }, body: new URLSearchParams({ To: to, From: t.from, Body: subject }), signal: AbortSignal.timeout(10_000) }); if (!r.ok) throw new Error(`sms ${r.status}`);
  };
}

export function pusher(cfg: Config, vault: Vault) {
  let keys = vault.kv.get('vapid')?.value; if (!keys) vault.kv.put({ id: 'vapid', value: keys = JSON.stringify(webpush.generateVAPIDKeys()) }); const k = JSON.parse(keys) as { publicKey: string; privateKey: string }; const subject = cfg.url.startsWith('https://') ? cfg.url : 'https://localhost';
  return { key: k.publicKey, async send(user: string, n: { title: string; text: string; href: string; tag: string }) { await Promise.all(vault.push.by('user', user).map((s) => webpush.sendNotification(JSON.parse(s.sub), JSON.stringify(n), { TTL: 86400, vapidDetails: { subject, publicKey: k.publicKey, privateKey: k.privateKey } }).catch((e: { statusCode?: number }) => { if (e.statusCode === 404 || e.statusCode === 410) vault.push.del(s.id); }))); } };
}

export function brain(cfg: Config) {
  if (!cfg.ai) return; const client = new Anthropic({ timeout: 45_000, maxRetries: 1 }), model = cfg.ai.model;
  return async (system: string, prompt: string) => {
    // `fallbacks`: se o filtro de segurança do modelo recusar por engano, o pedido segue para o modelo recomendado.
    const r = await client.beta.messages.create({ model, max_tokens: 8000, output_config: { effort: 'low' }, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', system, messages: [{ role: 'user', content: prompt }] });
    if (r.stop_reason === 'refusal' || r.stop_reason === 'max_tokens') throw new Error(`ia: ${r.stop_reason}`); const t = r.content.map((b) => (b.type === 'text' ? b.text : '')).join('').trim(); if (!t) throw new Error('ia: resposta vazia'); return t;
  };
}

// ---------- ligações: nunca se deixa um utilizador apontar o servidor para a rede interna ----------
export const internal = (ip: string) => { const v = ip.replace(/^::ffff:/i, ''); if (isIP(v) === 4) { const [a, b] = v.split('.').map(Number) as [number, number]; return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && (b === 168 || b === 0)) || (a === 198 && (b === 18 || b === 19)) || a >= 224; } return !/^[23]/.test(v) || /^2001:(0?db8|0{0,4}:)/i.test(v) || /^2002:/i.test(v); };
function fetchPage(u: URL, hops = 3): Promise<{ url: URL; html: string }> {
  return new Promise((ok, no) => {
    if (!/^https?:$/.test(u.protocol) || (u.port && !['80', '443'].includes(u.port)) || u.username) return no(new Error('endereço')); if (isIP(u.hostname.replace(/^\[|\]$/g, '')) && internal(u.hostname.replace(/^\[|\]$/g, ''))) return no(new Error('interno'));
    const req = (u.protocol === 'https:' ? https : http).get(u, { timeout: 4000, headers: { 'user-agent': 'Mozilla/5.0 (compatible; LinkPreview/1.0)', accept: 'text/html', 'accept-language': 'pt-PT,pt;q=0.9,en;q=0.5' }, lookup: (h, o, cb) => lookup(h, { ...o, all: true }, (e, list) => { if (e) return cb(e, '', 4); const good = list.filter((a) => !internal(a.address)); if (!good.length) return cb(new Error('interno') as NodeJS.ErrnoException, '', 4); if (o.all) (cb as unknown as (e: null, l: typeof good) => void)(null, good); else cb(null, good[0]!.address, good[0]!.family); }) }, (r) => {
      if (r.statusCode! >= 300 && r.statusCode! < 400 && r.headers.location && hops) { r.destroy(); let next: URL; try { next = new URL(r.headers.location, u); } catch { return no(new Error('endereço')); } return ok(fetchPage(next, hops - 1)); } if (r.statusCode !== 200 || !/html/.test(r.headers['content-type'] ?? '')) { r.destroy(); return no(new Error('tipo')); }
      let html = ''; r.setEncoding('utf8'); const end = () => ok({ url: u, html }); r.on('data', (d: string) => { html += d; if (html.length > 400_000 || /<\/head>/i.test(d)) { end(); r.destroy(); } }); r.on('end', end); r.on('error', no);
    }); req.on('timeout', () => req.destroy(new Error('tempo'))); req.on('error', no); setTimeout(() => req.destroy(new Error('tempo')), 6000).unref();
  });
}
const decode = (s: string) => s.replace(/&(amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);/gi, (m, k: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' })[k.toLowerCase()] ?? (k[0] === '#' ? String.fromCodePoint(Math.min(0x10ffff, k[1]!.toLowerCase() === 'x' ? parseInt(k.slice(2), 16) : Number(k.slice(1)))) : m)).replace(/\s+/g, ' ').trim();
const cards = new Map<string, LinkCard | undefined>();
export async function preview(link: string): Promise<LinkCard | undefined> {
  if (cards.has(link)) return cards.get(link); const card = await fetchPage(new URL(link)).then(({ url, html }): LinkCard | undefined => { const tag = (n: string) => { const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${n}["'][^>]*>`, 'i'))?.[0]?.match(/content=(["'])([\s\S]*?)\1/i)?.[2]; return m && decode(m); }; const site = url.hostname.replace(/^www\./, ''), title = tag('og:title') ?? decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? ''); const about = tag('og:description') ?? tag('description'); return title ? { url: link, title: title.slice(0, 200), site: (tag('og:site_name') ?? site).slice(0, 60), ...(about && { text: about.slice(0, 300) }) } : undefined; }, () => undefined);
  if (cards.size > 2000) cards.clear(); cards.set(link, card); return card;
}

// ---------- pagamentos ----------
export async function checkout(cfg: Config, user: string, cents: number): Promise<string> {
  const r = await fetch('https://api.stripe.com/v1/checkout/sessions', { method: 'POST', headers: { authorization: `Bearer ${cfg.stripe!.key}` }, signal: AbortSignal.timeout(15_000), body: new URLSearchParams({ mode: 'payment', success_url: `${cfg.url}/carteira?pago=1`, cancel_url: `${cfg.url}/carteira`, client_reference_id: user, 'metadata[user]': user, 'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': 'eur', 'line_items[0][price_data][unit_amount]': String(cents), 'line_items[0][price_data][product_data][name]': `Carregamento da carteira ${cfg.site}` }) });
  const j = await r.json() as { url?: string; error?: { message: string } }; if (!r.ok || !j.url) throw new Error(`stripe: ${j.error?.message ?? r.status}`); return j.url;
}
/** Confirma que o aviso vem mesmo do Stripe e que não é uma repetição antiga. */
export function paid(cfg: Config, body: string, header: string, now = Date.now()): { user: string; cents: number; ref: string } | undefined {
  const parts = header.split(',').map((p) => p.split('=') as [string, string]), t = parts.find(([k]) => k === 't')?.[1], want = createHmac('sha256', cfg.stripe!.hook).update(`${t}.${body}`).digest(); if (!t || Math.abs(now / 1000 - Number(t)) > 300 || !parts.some(([k, v]) => { const b = Buffer.from(v ?? '', 'hex'); return k === 'v1' && b.length === want.length && timingSafeEqual(b, want); })) throw new Error('assinatura');
  const e = JSON.parse(body) as { type: string; data: { object: { id: string; payment_status: string; amount_total: number; currency: string; client_reference_id?: string } } }, o = e.data.object; return (e.type === 'checkout.session.completed' || e.type === 'checkout.session.async_payment_succeeded') && o.payment_status === 'paid' && o.currency === 'eur' && o.client_reference_id ? { user: o.client_reference_id, cents: o.amount_total, ref: `stripe:${o.id}` } : undefined;
}

// ---------- Google e Apple ----------
const b64 = (s: string | Buffer) => Buffer.from(s).toString('base64url');
export const providers = (cfg: Config) => ({
  ...(cfg.google && { google: { auth: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token', issuers: ['https://accounts.google.com', 'accounts.google.com'], id: cfg.google.id, secret: () => cfg.google!.secret, scope: 'openid email profile', form: false } }),
  ...(cfg.apple && { apple: { auth: 'https://appleid.apple.com/auth/authorize', token: 'https://appleid.apple.com/auth/token', issuers: ['https://appleid.apple.com'], id: cfg.apple.id, scope: 'name email', form: true, secret: () => { const a = cfg.apple!, now = Math.floor(Date.now() / 1000), h = `${b64(JSON.stringify({ alg: 'ES256', kid: a.key }))}.${b64(JSON.stringify({ iss: a.team, iat: now, exp: now + 300, aud: 'https://appleid.apple.com', sub: a.id }))}`; return `${h}.${b64(sign('sha256', Buffer.from(h), { key: createPrivateKey(a.pem), dsaEncoding: 'ieee-p1363' }))}`; } } }),
});
export type Provider = { auth: string; token: string; issuers: string[]; id: string; secret(): string; scope: string; form: boolean };
export async function exchange(p: Provider, code: string, verifier: string, redirect: string, nonce: string) {
  const r = await fetch(p.token, { method: 'POST', signal: AbortSignal.timeout(10_000), body: new URLSearchParams({ grant_type: 'authorization_code', code, client_id: p.id, client_secret: p.secret(), redirect_uri: redirect, code_verifier: verifier }) }), j = await r.json() as { id_token?: string }; if (!r.ok || !j.id_token) throw new Error('troca');
  // O testemunho vem diretamente do fornecedor por TLS, o que a norma aceita em vez de verificar a assinatura.
  const c = JSON.parse(Buffer.from(j.id_token.split('.')[1]!, 'base64url').toString()) as { iss: string; aud: string; exp: number; nonce?: string; sub: string; email?: string; email_verified?: boolean | string; name?: string }; if (!p.issuers.includes(c.iss) || c.aud !== p.id || c.exp * 1000 < Date.now() || c.nonce !== nonce) throw new Error('testemunho'); return { sub: c.sub, email: String(c.email_verified) === 'true' ? c.email?.toLowerCase() : undefined, name: c.name };
}
