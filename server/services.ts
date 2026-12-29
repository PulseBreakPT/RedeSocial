// Serviços de fora: email, SMS, avisos no telemóvel, IA e pré-visualização de ligações.
import { createPrivateKey, randomBytes, scrypt, sign, timingSafeEqual } from 'node:crypto';
import { lookup } from 'node:dns';
import https from 'node:https';
import { isIP } from 'node:net';
import nodemailer from 'nodemailer';
import * as webpush from 'web-push';
import { parsePushSubscription, sessionValid, type Vault } from '../core/auth';
import { ipAddress } from './webSecurity';
import { boundedPreview } from './previewBudget';
import { boundedPush, boundedSmtpUrl, MAIL_DEADLINE } from './deliveryBudget';
import type { LinkCard } from '../core/types';
import type { Config } from './config';
import { childSafetyConfig, SAFETY_MAILBOX, SAFETY_SMTP_ACCOUNT } from './childSafetyAlerts';
import { deliveryFailure, smtpOutcome, type RecoveryDeliveryReport, type RecoveryChannel, type RecoveryOutcome } from './recoveryDeliveryMetrics';
import {emailPresentation,localMailLogo} from './emailPresentation';

// Scrypt com 32 MiB e três iterações (r=8,p=3); o formato v2 preserva a leitura dos hashes anteriores.
const N=2**15, derive=(p:string,salt:Buffer,cost:number)=>new Promise<Buffer>((ok,no)=>scrypt(p.normalize('NFKC'),salt,32,{N,r:8,p:cost,maxmem:64*1024*1024},(e,k)=>e?no(e):ok(k)));
export const hash=async(p:string)=>{const salt=randomBytes(16);return `scrypt$v2$${salt.toString('base64')}$${(await derive(p,salt,3)).toString('base64')}`;};
export const verify=async(p:string,h:string)=>{const parts=h.split('$'),legacy=parts.length===3&&parts[0]==='scrypt',modern=parts.length===4&&parts[0]==='scrypt'&&parts[1]==='v2';if(!legacy&&!modern)return false;const salt=Buffer.from(parts[legacy?1:2]??'','base64'),expected=Buffer.from(parts[legacy?2:3]??'','base64');if(salt.length!==16||expected.length!==32)return false;return timingSafeEqual(await derive(p,salt,legacy?1:3),expected);};


export function deliverer(cfg: Config, reportRecovery?: RecoveryDeliveryReport) {
  const mail = cfg.smtp ? nodemailer.createTransport(boundedSmtpUrl(cfg.smtp)) : undefined;
  const logo=mail?localMailLogo(cfg.web):undefined;
  return async (to: string, subject: string, body: string, options?: {internalChildAlert?: true; recoveryCode?: true}) => {
    // A telemetria não interfere com a entrega e nunca recebe contacto, texto ou erro bruto.
    const watch = options?.recoveryCode && !options.internalChildAlert;
    const report = (channel: RecoveryChannel, outcome: RecoveryOutcome) => {
      if (watch) try { reportRecovery?.(channel, outcome); } catch { /* a entrega conserva o percurso original */ }
    };
    if(options?.internalChildAlert&&(to!==SAFETY_MAILBOX||!childSafetyConfig(cfg).mailConfigured))throw new Error('Canal reservado indisponível.');
    if (to.includes('@')) {
      if (!mail) { report('email','configuration'); throw new Error('sem email'); }
      try {
        const info=await mail.sendMail({ from: options?.internalChildAlert?`Lusorae <${SAFETY_SMTP_ACCOUNT}>`:cfg.from || `${cfg.site} <nao-responder@${new URL(cfg.url).hostname}>`, to, subject, text: body, ...emailPresentation(cfg.site,new URL(cfg.url).origin,subject,body,logo), ...(options?.internalChildAlert&&{headers:{'Auto-Submitted':'auto-generated','X-Auto-Response-Suppress':'All'}}), signal: AbortSignal.timeout(MAIL_DEADLINE) });
        if(options?.internalChildAlert&&(!Array.isArray(info.accepted)||!info.accepted.some((address:unknown)=>typeof address==='string'&&address.toLowerCase()===SAFETY_MAILBOX)))throw new Error('Canal reservado não confirmou aceitação SMTP.');
        if (watch) report('email',smtpOutcome(info));
        return;
      } catch (error) { if (watch) report('email',deliveryFailure(error)); throw error; }
    }
    const t = cfg.twilio; if (!t) { report('sms','configuration'); throw new Error('sem sms'); }
    let r: Response;
    try { r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${t.sid}/Messages.json`, { method: 'POST', headers: { authorization: `Basic ${Buffer.from(`${t.sid}:${t.token}`).toString('base64')}` }, body: new URLSearchParams({ To: to, From: t.from, Body: subject }), signal: AbortSignal.timeout(10_000) }); }
    catch (error) { if (watch) report('sms',deliveryFailure(error)); throw error; }
    if (!r.ok) { report('sms','rejected'); throw new Error(`sms ${r.status}`); }
    report('sms','accepted');
  };
}

export function pusher(cfg: Config, vault: Vault) {
  let keys = vault.kv.get('vapid')?.value; if (!keys) vault.kv.put({ id: 'vapid', value: keys = JSON.stringify(webpush.generateVAPIDKeys()) }); const k = JSON.parse(keys) as { publicKey: string; privateKey: string }; const subject = cfg.url.startsWith('https://') ? cfg.url : 'https://localhost';
  // Uma subscrição Web Push pertence ao navegador, não à conta que está visível.
  // Nunca transportar nomes, mensagens, identificadores ou destinos privados para o ecrã bloqueado.
  const activity=JSON.stringify({title:'Lusorae',text:'Tens atividade nova. Abre o Lusorae para ver.',tag:'lusorae-activity',href:'/'});
  return { key: k.publicKey, async send(user: string, _n: { title: string; text: string; href: string; tag: string }) {
    await Promise.all(vault.push.by('user',user).map(async s=>{
      const current=()=>vault.push.get(s.id)===s;
      const eligible=()=>{const session=vault.sessions.get(s.session);return current()&&!!session&&session.user===user&&sessionValid(session,Date.now());};
      const discard=()=>{if(current())vault.push.del(s.id);};
      if(!eligible()){discard();return;}
      let sub;try{sub=parsePushSubscription(s.sub);}catch{discard();return;}
      // boundedPush executa numa microtarefa: confirma novamente a sessão e a subscrição.
      await boundedPush(async options=>{
        if(!eligible()){discard();return;}
        await webpush.sendNotification(sub,activity,{...options,TTL:86400,vapidDetails:{subject,publicKey:k.publicKey,privateKey:k.privateKey}});
      }).catch((e:{statusCode?:number})=>{if(e.statusCode===404||e.statusCode===410)discard();});
    }));
  } };
}

/**
 * Orçamento de chamadas IA externas = zero. Chaves/configurações antigas não são
 * autorização para enviar dados ou incorrer em custos. Não instanciar o SDK.
 * Reativação exige uma alteração expressamente autorizada, avaliação de privacidade
 * e provas de limites, nunca apenas a presença de uma variável de ambiente.
 */
export function brain(_cfg: Config): import('../core/ctx').Env['ai'] { return undefined; }

// ---------- ligações: nunca se deixa um utilizador apontar o servidor para a rede interna ----------
export const internal = (value:string) => {
  const ip=ipAddress(value); if(!ip)return true; const [a,b,c]=ip.words;
  if(ip.version===4)return a===0||a===10||a===127||a===100&&b!>=64&&b!<128||a===169&&b===254||a===172&&b!>=16&&b!<32||a===192&&(b===168||b===0||b===2||b===88&&c===99)||a===198&&(b===18||b===19||b===51&&c===100)||a===203&&b===0&&c===113||a!>=224;
  return (a!&0xe000)!==0x2000||a===0x2001&&(b!<0x200||b===0xdb8)||a===0x2002||a===0x3fff&&b!<0x1000;
};
// Defesa adicional para ensaios e eventual reativação explícita. Mesmo URLs sem query
// podem conter informação privada no caminho: esta validação NÃO autoriza o envio.
export function previewTarget(u: URL) {
  return u.protocol === 'https:' && (!u.port || u.port === '443') && !u.username && !u.password && !u.href.includes('?') && !u.href.includes('#');
}
function fetchPage(u: URL, hops = 3, deadline = Date.now()+6000): Promise<{ url: URL; html: string }> {
  return new Promise((ok, no) => {
    if (Date.now()>=deadline || !previewTarget(u)) return no(new Error('endereço')); if (isIP(u.hostname.replace(/^\[|\]$/g, '')) && internal(u.hostname.replace(/^\[|\]$/g, ''))) return no(new Error('interno'));
    const req = https.get(u, { timeout: 4000, headers: { 'user-agent': 'Mozilla/5.0 (compatible; LinkPreview/1.0)', accept: 'text/html', 'accept-language': 'pt-PT,pt;q=0.9,en;q=0.5' }, lookup: (h, o, cb) => lookup(h, { ...o, all: true }, (e, list) => { if (e) return cb(e, '', 4); const good = list.filter((a) => !internal(a.address)); if (!good.length) return cb(new Error('interno') as NodeJS.ErrnoException, '', 4); if (o.all) (cb as unknown as (e: null, l: typeof good) => void)(null, good); else cb(null, good[0]!.address, good[0]!.family); }) }, (r) => {
      if (r.statusCode! >= 300 && r.statusCode! < 400 && r.headers.location && hops) { r.destroy(); let next: URL; try { next = new URL(r.headers.location, u); } catch { return no(new Error('endereço')); } if(!previewTarget(next))return no(new Error('endereço')); return ok(fetchPage(next, hops - 1, deadline)); } if (r.statusCode !== 200 || !/html/.test(r.headers['content-type'] ?? '')) { r.destroy(); return no(new Error('tipo')); }
      let html = ''; r.setEncoding('utf8'); const end = () => ok({ url: u, html }); r.on('data', (d: string) => { html += d; if (html.length > 400_000 || /<\/head>/i.test(d)) { end(); r.destroy(); } }); r.on('end', end); r.on('error', no);
    }); req.on('timeout', () => req.destroy(new Error('tempo'))); req.on('error', no); const timer=setTimeout(() => req.destroy(new Error('tempo')), Math.max(1,deadline-Date.now()));timer.unref();req.once('close',()=>clearTimeout(timer));
  });
}
const decode = (s: string) => s.replace(/&(amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);/gi, (m, k: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' })[k.toLowerCase()] ?? (k[0] === '#' ? String.fromCodePoint(Math.min(0x10ffff, k[1]!.toLowerCase() === 'x' ? parseInt(k.slice(2), 16) : Number(k.slice(1)))) : m)).replace(/\s+/g, ' ').trim();
// Não ligado ao arranque normal do servidor: reativação exige revisão de finalidade,
// informação ao utilizador e autorização explícita.
export const preview=boundedPreview(async(link:string):Promise<LinkCard|undefined>=> {
  return fetchPage(new URL(link)).then(({ url, html }): LinkCard | undefined => { const tag = (n: string) => { const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${n}["'][^>]*>`, 'i'))?.[0]?.match(/content=(["'])([\s\S]*?)\1/i)?.[2]; return m && decode(m); }; const site = url.hostname.replace(/^www\./, ''), title = tag('og:title') ?? decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? ''); const about = tag('og:description') ?? tag('description'); const published = Date.parse(tag('article:published_time') ?? tag('datePublished') ?? '');
    return title ? { ...(published > 0 && published <= Date.now() && { published }), url: link, title: title.slice(0, 200), site: (tag('og:site_name') ?? site).slice(0, 60), ...(about && { text: about.slice(0, 300) }) } : undefined; }, () => undefined);
});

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
