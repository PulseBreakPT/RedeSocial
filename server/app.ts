import { disposable } from './disposable';
import {activityEmail} from '../core/emailTemplates';
import {reviewCookieScope} from './reviewPrefix';
import { LANDING_CSP, publicRootConfig, publishedLanding, rootSession } from './publicRoot';
import { requireTermsForUgc } from '../core/termsGate';
// O servidor: um processo que atende pedidos, mantém as ligações abertas e entrega o site.
import { annualReport, checkExposure, inactiveAccounts } from './trust';
import { modern } from '../core/antigo';
import { createHash } from 'node:crypto';
import { otpDigest } from './otpSecurity';
import { protectTotp } from './totpProtection';
import { existsSync, readdirSync, readFileSync, lstatSync } from 'node:fs';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, relative } from 'node:path';
import { Readable } from 'node:stream';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { WebSocketServer, type WebSocket } from 'ws';
import { accessOf, authCall, closeSessions, createVault, digest, external, purge, sessionOf, sessionValid, staffSessionVerified, sweepVault, token, warmLoginDummy, type AuthEnv, type Methods } from '../core/auth';
import { active, adultBetaRestricted, as, friendIds, type Ctx, type Env } from '../core/ctx';
import { peekMedia } from '../core/porta';
import { canReadMedia } from '../core/mediaAccess';
import { madeByAi, sniff } from '../core/files';
import { sharedMediaName } from '../core/mediaName';
import { privatePng } from './pngPrivacy';
import { privateWebp, WEBP_MAX as PHOTO_MAX } from './webpPrivacy';
import { privateJpeg } from './jpegPrivacy';
import { privateGif } from './gifPrivacy';
import { call, Fault } from '../core/index';
import { halt } from '../core/site';
import { dropFromRooms } from '../core/rooms';
import { createDb, tableOf } from '../core/store';
import { MIN, newId } from '../core/text';
import { tick } from '../core/tick';
import { childSafetyAlerts, childSafetyConfig } from './childSafetyAlerts';
import { selectDatabaseBackend, type Config } from './config';
import { espreita } from '../core/porteiro';
import { porRever, reveAntigo } from '../core/mod';
import { alivia, leveId, porAliviar } from './leve';
import { acabaTroca, estadoLimpeza, inicia, limpa, limpaAntigo, limpavel, porLimpar, semRisco, varreRestos } from './limpa';
import { cabe, disco, ESPACO, pastas } from './espaco';
import { apagados, apagadosConfig, type Apagados } from './apagados';
import { findFfmpeg, watcher } from './nudez';
import * as ext from './services';
import { internalFault, securityWatch, type SecuritySignal } from './securityWatch';
import { raiseSecuritySignal } from '../core/opsAdmin';
import { recoveryDeliveryMetrics } from './recoveryDeliveryMetrics';
import { disk, postgres, sqlite, type Change } from './storage';
import { assertPrivateStorage } from './storageSecurity';
import { releaseActivated } from './releaseActivation';
import { forecaster } from '../core/weather';
import { effectiveUpload } from '../core/adminConfig';
import {publicIce,sessionIce} from './ice';
import { backupConfig, encryptedBackups } from './backup';
import { assertWebConfig, canonicalOrigin, clientIP, formContent, jsonContent, privatePath, publicArtifact, rateLimiter, requestTarget, secureTransport } from './webSecurity';

const STATUS = { invalido: 400, entrar: 401, proibido: 403, nada: 404, limite: 429, conflito: 409 } as const;
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.ico': 'image/x-icon' };

export async function start(cfg: Config, services: Partial<Pick<typeof ext, 'preview'>> & { deliver?: AuthEnv['deliver']; ai?: Env['ai']; weather?: Env['weather']; nudez?: Env['nudez']; releaseReady?: () => boolean; /** Só para ensaios: a parte ocupada do disco. */ discoUsado?: () => Promise<number | undefined> } = {}) {
  const backend=selectDatabaseBackend(cfg);
  if(cfg.bindHost&&!['127.0.0.1','::1','0.0.0.0','::'].includes(cfg.bindHost))throw new Error('LARGO_BIND_HOST deve ser um endereço local ou wildcard explícito.');
  const origin = assertWebConfig(cfg),reviewScope=reviewCookieScope(cfg,origin),publicRoot=publicRootConfig(cfg,origin),codeDigest=otpDigest(cfg.otpKey),totpProtection=protectTotp(cfg.totpKey,[cfg.otpKey,cfg.backupKey]);
  if(cfg.production&&cfg.totpKey===undefined)console.warn('LARGO_TOTP_KEY não configurada; proteção em repouso dos segredos TOTP não está ativa.');
  if(cfg.production&&cfg.otpKey===undefined)console.warn('LARGO_OTP_KEY não configurada; códigos temporários não sobrevivem a reinícios.');
  // ---------- dados ----------
  let queue: Change[] = [], busy: Promise<void> | undefined, closed = false;
  // Durante o ensaio o VAPID pode gerar uma linha em memória. Não a grava,
  // não executa tarefas de fundo e não aceita pedidos da aplicação.
  let released = !cfg.releaseStage, accepting = false;
  const releaseReady = () => !cfg.releaseStage || (services.releaseReady ?? (()=>releaseActivated(cfg.releaseStage!)))();
  const eraseCfg = apagadosConfig(cfg.erasureDir,cfg.erasureKey,!!cfg.erasureInit,[cfg.otpKey,cfg.totpKey,cfg.backupKey]); let diary: Apagados | undefined;
  if(cfg.production&&!eraseCfg)console.warn('LUSORAE_ERASURE_DIR e LUSORAE_ERASURE_KEY não configuradas; repor uma cópia antiga pode trazer de volta o que já se apagou.');
  const wrote = (table: string, id: string, row: unknown) => { diary?.saw(table, id, row); queue.push({ table, id, json: row === null ? null : JSON.stringify(row) }); };
  assertPrivateStorage(cfg);
  const pg = backend==='postgresql' ? await postgres(cfg) : undefined, store = pg?.store ?? await sqlite(cfg.dir), files = pg && cfg.mediaInDb ? pg.files : disk(cfg.media), db = createDb(wrote), vault = createVault(wrote);
  await store.load((t, row) => { const table = t.startsWith('s_') ? (vault as never as Record<string, { load(r: unknown): void }>)[t.slice(2)] : tableOf(db, t); const k = table && modern(t, row); if (k) table.load(k as never); });
  /** Se a gravação falhar o processo termina: mais vale reiniciar com o que está gravado do que responder com dados que se vão perder. */
  const settle = async (): Promise<void> => { if(!released)return; while (!closed && (queue.length || busy)) { if (busy) { await busy; continue; } diary?.flush(); const list = queue; queue = []; busy = store.save(list).catch((e) => { console.error('Falha ao gravar dados',internalFault(e,'','gravar')); process.exit(1); }).finally(() => { busy = undefined; }); await busy; }
    // Só se dá uma conta por apagada depois de a base e os ficheiros o estarem.
    if (!closed && diary?.waiting() && !dropping.size) diary.confirm(); };
  /** Ficheiros por apagar. O que falhar fica aqui e tenta-se outra vez. */
  const dropping = new Set<string>();
  const sweepFiles = async () => { const ids = [...dropping]; if (!ids.length) return; try { await files.drop(ids); ids.forEach((k) => dropping.delete(k)); } catch (e) { console.error('Falha ao apagar ficheiros',cfg.production?'':(e as Error).name); } };

  // ---------- pessoas ligadas ----------
  const live = new Map<string, Set<WebSocket>>(), bySession = new Map<string, Set<WebSocket>>(), gone = new Map<string, NodeJS.Timeout>();
  const recoveryDelivery = recoveryDeliveryMetrics(line => console.info(line));
  const deliver = services.deliver ?? ext.deliverer(cfg,recoveryDelivery.record), push = ext.pusher(cfg, vault), ai = services.ai ?? ext.brain(cfg), mailed = new Map<string, number>();
  const reservedAlerts=childSafetyAlerts(vault,childSafetyConfig(cfg),deliver,settle);
  const backup = backupConfig(cfg.backupDir,cfg.backupKey,[cfg.web,cfg.media]);
  const identities=new Map<string,string[]>();
  for (const line of (process.env.LARGO_CONFIRMED_ACCOUNTS??'').split(';')) {
    const ids=line.split(',').map(s=>s.trim()).filter(Boolean);
    for(const id of ids) identities.set(id,ids);
  }
  const eyes = services.nudez || !cfg.nudity ? undefined : watcher(), nudez: Env['nudez'] = services.nudez ?? (eyes && ((m) => eyes.look(m, () => files.get(m.id))));
  const env: Env = {
    ...(nudez && { nudez }),
    ...(reviewScope&&{reviewPrefix:true as const}),
    // O servidor real não dispõe ainda de prova de relação parental. O motor simulado não é evidência.
    requireGuardianVerification: true, requireTermsForUgc:true, adultBetaOnly:cfg.adultBetaOnly, registrationClosedByConfig:cfg.registrationClosedByConfig,
    linkedAccounts:id=>identities.get(id)??[id],
    ...(backup && { backups: encryptedBackups(db,vault,backup) }),
    trustedReporters: new Set((process.env.LARGO_TRUSTED_REPORTERS??'').split(',').map(k=>k.trim()).filter(Boolean)),
    // Não contactar destinos externos ao produzir cartões de ligações. A injeção explícita é só para ensaios controlados.
    online: (u) => live.has(u), limits: cfg.limits, ...(services.preview && {preview:services.preview}),
    // O servidor pede por toda a gente: quem dá o tempo não chega a ver o endereço de ninguém.
    weather: services.weather ?? forecaster({ agent: `${cfg.site.replace(/[^\x20-\x7e]/g, '')}/1.0 (+${cfg.url})` }), ...(ai && { ai }), after: (ms, fn) => { setTimeout(() => { fn(); void settle(); }, ms).unref(); },
    emit(to, e) { const m = JSON.stringify(e); for (const u of to) for (const s of live.get(u) ?? []) if(!authorisedSocket(s))s.close(4001); else if(s.readyState===1&&s.bufferedAmount<2_000_000)s.send(m); },
    push(user, n) { if (live.has(user)||adultBetaRestricted(ctx(user),db.users.get(user))) return; void push.send(user, n); const u = db.users.get(user), c = vault.creds.get(user), key = `${user}:${n.tag}`, now = Date.now(); if (u?.settings.email && c?.email && c.emailOk && (cfg.smtp || services.deliver) && (mailed.get(key) ?? 0) < now - 6 * 36e5) { if (mailed.size > 50_000) mailed.clear(); mailed.set(key, now); const msg=activityEmail(cfg.site,origin); void deliver(c.email,msg.subject,msg.body).catch(() => {}); } },
    ...((cfg.smtp || services.deliver) && { write: (to: string, subject: string, text: string) => { void deliver(to, `${subject} | ${cfg.site}`, text).catch((e: Error) => console.error('Falha ao enviar email',cfg.production?'':e.name)); } }),
    dropMedia(ids) { if (!ids.length) return; ids.forEach((k) => dropping.add(k).add(leveId(k))); void sweepFiles().then(settle); },
    prepareAccountErasure: (u, at) => diary?.prepare(u, at),
    closeAccount(u) { for (const s of purge(vault, u)) for (const w of bySession.get(s) ?? []) w.close(4001); },
    signOut(u) { const out = closeSessions(vault, u); for (const s of out) for (const w of bySession.get(s) ?? []) w.close(4001); return out.length; }, access: (u) => accessOf(vault, u),
    childSafetyAlertStatus:reservedAlerts.status,
    status: () => ({ kind: 'servidor', since: Date.now() - process.uptime() * 1000, store: pg ? 'Postgres' : 'SQLite', memory: process.memoryUsage().rss, sockets: [...live.values()].reduce((t, l) => t + l.size, 0), queue: queue.length, minutes: pulse(), services: [['Limpeza de dados em vídeos e áudios', !!ffmpeg], ['Vídeos e áudios antigos já limpos', Object.values(estadoLimpeza(db, vault.kv)).every((n) => !n)], ['Espaço em disco', (usedNow ?? 0) < ESPACO.aviso], ['Registo do que foi apagado', !!diary?.ok()], ['Email', methods.email], ['SMS', methods.sms], ['Notificações push', !!push.key], ['Entrar com Google', methods.google], ['Entrar com Apple', methods.apple], ['Ajuda com IA', !!ai], ['Deteção de nudez em fotografias', services.nudez ? true : !!eyes?.state().photos], ['Deteção de nudez em vídeos', services.nudez ? true : !!eyes?.state().videos]] }),
  };
  // Quantos pedidos por minuto, quantos falharam do nosso lado e quanto demoraram. Só somas, e só da última hora.
  const beats = new Map<number, { n: number; bad: number; ms: number; denied:number; limited:number }>(), beatOf = (ms: number, status: number) => { const k = Math.floor(Date.now() / MIN), b = beats.get(k) ?? { n: 0, bad: 0, ms: 0, denied:0, limited:0 }; beats.set(k, { n: b.n + 1, bad: b.bad + Number(status>=500), ms: b.ms + ms, denied:b.denied+Number([400,401,403,409,413,415].includes(status)),limited:b.limited+Number(status===429) }); if (beats.size > 61) for (const o of beats.keys()) if (o < k - 60) beats.delete(o); }, pulse = () => { const k = Math.floor(Date.now() / MIN); return Array.from({ length: 60 }, (_, i) => { const b = beats.get(k - 59 + i); return { n: b?.n ?? 0, bad: b?.bad ?? 0, ms: b ? Math.round(b.ms / b.n) : 0, denied:b?.denied??0, limited:b?.limited??0 }; }); };
  const ctx = (me = ''): Ctx => ({ db, env, me, now: Date.now() });
  const methods: Methods = { server: true, adultBetaOnly:cfg.adultBetaOnly, email: !!cfg.smtp || !!services.deliver, sms: !!cfg.twilio, google: !!cfg.google, apple: !!cfg.apple, passkeys: true, push: push.key, ai: !!ai, ice: publicIce(cfg.ice), maxUpload: cfg.maxUpload };
  const hit = rateLimiter(cfg.limits);
  let alertMail = 0; const halted = new AbortController();
  const watch = securityWatch(db, (s: SecuritySignal) => {
    console.warn('Alerta de segurança:', s.kind, s.count);
    const fresh = raiseSecuritySignal(as(ctx(), 'sistema'), s), to = cfg.admin;
    // Fora da aplicação vai só o aviso de que há um alerta, no máximo um por hora.
    if (fresh && to?.includes('@') && methods.email && alertMail <= Date.now()) { alertMail = Date.now() + 60 * MIN; void deliver(to, `Alerta de segurança | ${cfg.site}`, `Há um alerta de segurança novo. Abre a administração, em Segurança, para o veres: ${origin}/administracao?ver=seguranca`).catch(() => console.error('Falha ao enviar o alerta de segurança.')); }
  });
  // Sem esta ferramenta não se sabe tirar a localização: mais vale não aceitar do que a mostrar.
  const ffmpeg = findFfmpeg(); if (cfg.production && !ffmpeg) console.error('Sem ffmpeg: os vídeos e os áudios ficam recusados, menos WebM e OGG, porque não se lhes consegue tirar a localização.');
  const measure = disco(pastas(cfg)); let usedNow: number | undefined, diskMail = 0;
  const room = async () => { usedNow = await (services.discoUsado ?? measure)(); if (usedNow !== undefined && usedNow >= ESPACO.aviso && diskMail <= Date.now()) { diskMail = Date.now() + 24 * 60 * MIN; console.error(`Disco a ${Math.round(usedNow * 100)}%.`); if (cfg.admin?.includes('@') && methods.email) void deliver(cfg.admin, `Espaço no servidor | ${cfg.site}`, `O disco do servidor está a ${Math.round(usedNow * 100)}%. A 85% os vídeos, os áudios e os ficheiros ficam em pausa, e a 95% todos os envios. Liberta espaço antes disso.`).catch(() => console.error('Falha ao enviar o alerta de espaço.')); } return usedNow; };
  const uploads = new Map<string, { n: number; bytes: number }>(); let uploading = 0, authenticating = 0, visiting = 0, photoProcessing=0;

  // ---------- pedidos ----------
  const secure = origin.startsWith('https://'), NAME = reviewScope?.account??(secure ? '__Host-contas' : 'contas'), origins = new Map([origin, ...cfg.extraOrigins.map(canonicalOrigin)].map(o => [o, o] as const));
  const cookies = (q: IncomingMessage) => Object.fromEntries((q.headers.cookie ?? '').split(';').map((c) => { const i = c.indexOf('='); return [c.slice(0, i).trim(), c.slice(i + 1).trim()]; })), tokens = (q: IncomingMessage) => (cookies(q)[NAME] ?? '').split('.').filter((t) => /^[\w-]{20,60}$/.test(t)).slice(0, 6);
  const ipOf = (q: IncomingMessage) => clientIP(q, cfg);
  const cookie = (r: ServerResponse, value: string) => r.appendHeader('set-cookie', `${value}; Path=${reviewScope?.path??'/'}; HttpOnly${secure ? '; Secure' : ''}`), allowedOrigin = (q: IncomingMessage) => { const o = q.headers.origin; return typeof o === 'string' ? origins.get(o) : undefined; };
  const authEnv = (q: IncomingMessage, r: ServerResponse): AuthEnv => ({ x: ctx(), vault, methods: {...methods,maxUpload:effectiveUpload(ctx(),cfg.maxUpload)}, tokens: tokens(q), set: (t) => cookie(r, `${NAME}=${t.join('.')}; Max-Age=${t.length ? 90 * 86400 : 0}; SameSite=Lax`), ua: q.headers['user-agent'] ?? '', ip: ipOf(q), origin, site: cfg.site, ...(cfg.admin && { admin: cfg.admin }), allowFirstAdmin:cfg.allowFirstAdmin, disposable, ...(process.env.LARGO_EXPOSURE_DIR && {checkExposure:(p:string)=>checkExposure(p,process.env.LARGO_EXPOSURE_DIR!)}), hash: ext.hash, verify: ext.verify, codeDigest, totpProtection, deliver, hit, closed: (l) => l.forEach((s) => bySession.get(s)?.forEach((w) => w.close(4001))), passkeys: () => import('../core/passkeys') });
  const body = async (q: IncomingMessage, max = 512 * 1024) => { if (Number(q.headers['content-length'] ?? 0) > max) throw new Fault('Isso é grande demais para enviar.'); const all: Buffer[] = []; let n = 0; for await (const b of q) { n += (b as Buffer).length; if (n > max) throw new Fault('Isso é grande demais para enviar.'); all.push(b as Buffer); } return Buffer.concat(all).toString('utf8'); };
  const json = (r: ServerResponse, status: number, v: unknown) => { r.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); r.end(JSON.stringify(v ?? null)); };
  const go = (r: ServerResponse, to: string) => { r.writeHead(303, { location: to, 'cache-control': 'no-store' }); r.end(); };

  async function api(q: IncomingMessage, r: ServerResponse, path: string, url: URL) {
    const ip = ipOf(q), oauth = path.match(/^\/api\/oauth\/(google|apple)(\/volta)?$/);
    hit(`api-ip:${ip}`, 1800, MIN);
    if (oauth) { hit(`oauth:${ip}`, 30, 10 * MIN); return social(q, r, url, oauth[1] as 'google' | 'apple', !!oauth[2]); }
    // Origem exata, incluindo porta. Cookies sozinhos nunca autorizam um POST (CSRF).
    const allowed = allowedOrigin(q);
    if (!allowed) throw new Fault('Pedido de outra origem recusado.', 'proibido');
    // O valor emitido vem da configuração validada, nunca diretamente do cabeçalho recebido.
    r.setHeader('vary', 'Origin'); r.setHeader('access-control-allow-origin', allowed); r.setHeader('access-control-allow-credentials','true');
    const expected = q.headers['x-largo-account']; const checkActor = (actual?: string) => { if (expected !== undefined && expected !== actual) throw new Fault('A conta ativa mudou. Atualiza a página.', 'conflito'); };
    const auth = path.match(/^\/api\/auth\/(\w+)$/), rpc = path.match(/^\/api\/rpc\/(\w+)$/), file = path === '/api/media';
    if (!auth && !rpc && !file) throw new Fault('Alguma coisa não bateu certo. Atualiza a página.', 'nada');
    if (q.method === 'OPTIONS') {
      const headers = String(q.headers['access-control-request-headers'] ?? '').toLowerCase().split(',').map(h => h.trim()).filter(Boolean);
      if (q.headers['access-control-request-method'] !== 'POST' || headers.some(h => !['content-type','x-largo-account'].includes(h))) throw new Fault('Pedido de outra origem recusado.','proibido');
      r.writeHead(204, { 'access-control-allow-methods':'POST', 'access-control-allow-headers':'Content-Type, X-Largo-Account', 'access-control-max-age':'600', 'cache-control':'no-store' }); r.end(); return;
    }
    if (q.method !== 'POST') { r.writeHead(405, { allow: 'POST, OPTIONS', 'cache-control':'no-store' }); r.end(); return; }
    if ((auth || rpc) && !jsonContent(q)) { json(r,415,{error:'O pedido deve usar application/json.',code:'invalido'}); return; }
    if (auth) {
      // Quem está numa chamada sem conta pergunta de dois em dois segundos. Tem contas à parte para não fechar a porta a quem quer entrar.
      const visit = auth[1]!.startsWith('visit'); if (visit) { hit(`visita-ip:${ip}`, 400, MIN); if (visiting >= 64) throw new Fault('O serviço está bastante ocupado. Tenta novamente mais tarde.','limite'); }
      else hit(`auth-ip:${ip}`, 180, MIN); if (!visit && authenticating >= 8) throw new Fault('O serviço está bastante ocupado. Tenta novamente mais tarde.','limite');
      const publicAuth = ['state','peek','visit','visitAnswer','visitPulse','visitLeave','denounce','denounced','denounceMore','denounceAppeal','tryHandle','register','login','second','sendCode','loginCode','reset','passkeyLoginStart','passkeyLogin','switchTo'];
      if (visit) visiting++; else authenticating++; try { const input=JSON.parse(await body(q)||'null'); if(expected!==undefined&&!publicAuth.includes(auth[1]!)){const actual=(await sessionOf(vault,tokens(q)[0],Date.now()))?.user;if(auth[1]!=='logout'||actual!==undefined)checkActor(actual);} const started=performance.now(), floor=auth[1]==='login'?600:['sendCode','loginCode','reset'].includes(auth[1]!)?250:0, pad=async()=>{const left=floor-(performance.now()-started);if(left>0)await new Promise(ok=>setTimeout(ok,left));};let v:unknown;try{v=await authCall(authEnv(q,r),auth[1]!,input);}catch(e){if(e instanceof Fault&&e.code==='limite'&&['login','second','loginCode','reset'].includes(auth[1]!))watch.login();if(floor){await settle();await pad();}throw e;}await settle();await pad(); if(auth[1]==='visitPulse'&&(v as {ice?:unknown}).ice){const guest=input as {key:string};return json(r,200,{...v as object,ice:sessionIce(methods.ice,cfg.turn,`visita:${guest.key}`,Date.now())});} if(auth[1]==='state'){const state=v as import('../core/auth').AuthOut<'state'>,who=state.me&&db.users.get(state.me);return json(r,200,{...state,methods:{...state.methods,ice:sessionIce(methods.ice,cfg.turn,who&&!who.memorial&&active(ctx(who.id),who)&&!adultBetaRestricted(ctx(who.id),who)?who.id:undefined,Date.now())}});}return json(r,200,v); } finally { if (visit) visiting--; else authenticating--; }
    }
    const s = await sessionOf(vault, tokens(q)[0], Date.now()); if (!s || !db.users.has(s.user)) throw new Fault('Entra na tua conta para continuares.', 'entrar');
    checkActor(s.user);
    hit(`api-user:${s.user}`, 300, MIN);
    if (rpc) {
      if (['ask','assist'].includes(rpc[1]!)) hit(`ai:${s.user}`,15,MIN);
      const input=JSON.parse(await body(q)||'null')??undefined;
      // A receção pode demorar. A autorização anterior ao corpo JSON não vale para sempre.
      const refreshSession=():Ctx=>{
        const current=vault.sessions.get(s.id), now=Date.now();
        if(!current||current.user!==s.user||!sessionValid(current,now)||!db.users.has(current.user))throw new Fault('Entra na tua conta para continuares.','entrar');
        checkActor(current.user);
        return {...ctx(current.user),staffVerified:staffSessionVerified(vault,current,now),refreshSession};
      };
      let v:unknown;
      try{v=await call(refreshSession(),rpc[1]!, input);}
      catch(e){if(e instanceof Fault&&(e.code==='nada'||e.code==='proibido'))watch.denied(s.user);throw e;}
      // Levar os próprios dados é um direito, não uma recolha.
      if(rpc[1]!=='exportData')watch.read(s.user,v);
      await settle(); return json(r,200,v);
    }
    return upload(q,r,url,s.user,s.id);
  }
  async function upload(q: IncomingMessage, r: ServerResponse, url: URL, me: string, session: string) {
    const x=ctx(me), authorised=()=>{const u=db.users.get(me),ses=vault.sessions.get(session),now=Date.now();if(!active(ctx(me),u)||adultBetaRestricted(ctx(me),u)||u.memorial||!ses||ses.user!==me||!sessionValid(ses,now))throw new Fault('Esta conta não pode enviar ficheiros.','proibido');const current={...ctx(me),staffVerified:staffSessionVerified(vault,ses,now)};requireTermsForUgc(current);return current;};
    halt(authorised(),'ficheiros'); hit(`ficheiro:${me}`, 60, 10 * MIN); const used=await room(); cabe(used,false);
    const cap = effectiveUpload(x,cfg.maxUpload), length = q.headers['content-length'] === undefined ? undefined : Number(q.headers['content-length']);
    if (length !== undefined && (!Number.isSafeInteger(length) || length < 1 || length > cap)) throw new Fault('O tamanho do ficheiro é inválido ou excede o limite.');
    const current = uploads.get(me) ?? { n: 0, bytes: 0 }, remaining = cfg.quota - db.media.by('owner',me).reduce((t,m)=>t+m.size,0) - current.bytes;
    const budget = length ?? Math.min(cap,remaining); if (budget < 1 || budget > remaining) throw new Fault('Já não tens espaço na conta. Apaga publicações com vídeo para continuares.','limite');
    if (current.n >= 2 || uploading >= 24) throw new Fault('Há ficheiros a serem enviados. Espera que terminem.','limite');
    // Reservar o tamanho antes do primeiro await: dois uploads em paralelo não excedem a quota.
    current.n++; current.bytes += budget; uploads.set(me,current); uploading++;let photoReserved=false;
    try {
      const it=q[Symbol.asyncIterator](), head: Buffer[]= []; let n=0;
      while (n < Math.min(1_000_000,budget)) { const {value,done}=await it.next(); if(done)break; head.push(value as Buffer); n+=(value as Buffer).length; if(n>budget)throw new Fault('O ficheiro excede o limite.'); }
      const first=Buffer.concat(head); if (!first.length) throw new Fault('O ficheiro está vazio.');
      const num=(k:string,max:number)=>{const v=Number(url.searchParams.get(k));return Number.isFinite(v)&&v>0&&v<=max?v:undefined;}, id=newId('md'), t=sniff(first,q.headers['content-type']??''), asFile=url.searchParams.get('ficheiro')==='1';
      const incoming=(async function*(){let received=first.length;try{yield first;for(;;){const {value,done}=await it.next();if(done)return;received+=(value as Buffer).length;if(received>budget)throw new Fault('O ficheiro excede o limite.');yield value as Buffer;}}finally{await it.return?.();}})();
      const moving=!asFile&&limpavel(t.mime)&&(!!ffmpeg||!semRisco(t.mime)); cabe(used,asFile||t.kind!=='foto');
      if(!asFile&&(t.mime==='image/avif'||t.mime==='image/heic'))throw new Fault('Este formato de fotografia ainda não dá. Guarda-a em JPEG e envia outra vez, ou manda-a como ficheiro.');
      if(moving&&!ffmpeg)throw new Fault('De momento não conseguimos preparar vídeos nem áudios. Podes tentar mais tarde.','limite');
      const isWebp=t.mime==='image/webp'&&!asFile,isJpeg=t.mime==='image/jpeg'&&!asFile,isGif=t.mime==='image/gif'&&!asFile;if(isWebp||isJpeg||isGif){if(length!==undefined&&length>PHOTO_MAX)throw new Fault('As fotografias JPEG, WebP e GIF podem ter até 12 MB. Reduz a imagem antes de a enviar.','limite');if(photoProcessing>=4)throw new Fault('Há fotografias em processamento. Tenta novamente em breve.','limite');photoProcessing++;photoReserved=true;}
      const safe=t.mime==='image/png'&&!asFile?privatePng(incoming,budget):isWebp?privateWebp(incoming,budget):isJpeg?privateJpeg(incoming,budget):isGif?privateGif(incoming,budget):incoming;
      const grande=(e:Error)=>{throw e.message==='grande'?new Fault('O ficheiro excede o limite.'):e;};
      const size=moving?await limpa(ffmpeg!,Readable.from(safe),{mime:t.mime,head:first,max:budget,stop:halted.signal},(clean,n)=>files.put(id,clean(),n)).catch((e:Error)=>{if(e instanceof Fault)throw e;throw new Fault(t.kind==='video'?'Não conseguimos preparar este vídeo. Experimenta outra vez ou escolhe outro.':'Não conseguimos preparar este áudio. Experimenta outra vez ou escolhe outro.');})
        :await files.put(id,Readable.from(safe),budget).catch(grande);
      try { halt(authorised(),'ficheiros'); if(size>effectiveUpload(ctx(me),cfg.maxUpload)) throw new Fault('O ficheiro excede o limite.'); }
      catch(e){await files.drop([id]);throw e;}
      const w=num('w',20000),h=num('h',20000),dur=num('dur',36000),row=db.media.put({id,owner:me,kind:asFile?'ficheiro':t.kind,mime:t.mime,name:sharedMediaName(asFile?'ficheiro':t.kind,url.searchParams.get('name')??undefined,t.mime),size,at:Date.now(),...(w&&{w}),...(h&&{h}),...(dur&&{dur}),...((url.searchParams.get('ai')==='1'||madeByAi(first))&&{ai:true})}); await settle(); json(r,200,row);
    } finally { if(photoReserved)photoProcessing--; current.n--; current.bytes-=budget; uploading--; if(!current.n)uploads.delete(me); }
  }
  async function media(q: IncomingMessage, r: ServerResponse, id: string) {
    const m = db.media.get(id), s = await sessionOf(vault, tokens(q)[0], Date.now()); 
    // Sem poder ver com a conta, só passa o que o autor abriu nessa ligação, e quem foi bloqueado continua de fora.
    const viewer = s && db.users.get(s.user), limited = !!viewer && adultBetaRestricted(ctx(viewer.id), viewer), door = new URL(q.url ?? '', origin).searchParams.get('ver');
    const own = !!m && !!s && !(limited && m.owner !== s.user) && canReadMedia(ctx(s.user), id), open = !own && !limited && !!door && peekMedia(ctx(''), vault, door, id, viewer?.id);
    if (!m || (!own && !open) || !['GET', 'HEAD'].includes(q.method ?? '')) { if (viewer) watch.denied(viewer.id); r.writeHead(404, { 'cache-control': 'no-store' }); r.end(); return; }
    // Quem tem pouca rede pede a cópia leve. Enquanto não existe, segue o original.
    const light = !!m.leve && new URL(q.url ?? '', origin).searchParams.get('q') === 'leve', size = light ? m.leve! : m.size;
    const base = { 'content-type': light ? 'video/mp4' : m.mime, 'cache-control': 'private, no-store, max-age=0', vary: 'Cookie', 'cross-origin-resource-policy': 'same-origin', 'accept-ranges': 'bytes', 'content-security-policy': "default-src 'none'; sandbox", ...(m.kind === 'ficheiro' && { 'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(m.name)}` }) }, rg = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range ?? '');
    let from = 0, to = size - 1; if (rg && (rg[1] || rg[2])) { if (rg[1]) { from = Number(rg[1]); if (rg[2]) to = Math.min(to, Number(rg[2])); } else from = Math.max(0, size - Number(rg[2])); if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from > to) { r.writeHead(416, { 'cache-control': 'no-store', 'content-range': `bytes */${size}` }); r.end(); return; } r.writeHead(206, { ...base, 'content-range': `bytes ${from}-${to}/${size}`, 'content-length': to - from + 1 }); } else r.writeHead(200, { ...base, 'content-length': size });
    if (q.method === 'HEAD') { r.end(); return; } const st = files.get(light ? leveId(id) : id, from, to); st.on('error', () => r.destroy()); r.on('close', () => st.destroy()); st.pipe(r);
  }
  // ---------- entrar com Google ou Apple ----------
  async function social(q: IncomingMessage, r: ServerResponse, url: URL, name: 'google' | 'apple', back: boolean) {
    if ((!back && q.method !== 'GET') || (back && q.method !== (name === 'apple' ? 'POST' : 'GET')) || (back && name === 'apple' && !formContent(q))) throw new Fault('Método de entrada inválido.');
    const p = (ext.providers(cfg) as Record<string, ext.Provider>)[name]; if (!p) throw new Fault('Por aqui ainda não dá para entrar dessa maneira.', 'nada'); const redirect = `${origin}/api/oauth/${name}/volta`, CK = reviewScope?.oauth??(secure ? '__Host-ida' : 'ida');
    if (!back) { const state = token(18), nonce = token(18), verifier = token(48), bind = token(18); vault.codes.put({ id: `ida:${state}`, hash: await digest(bind), until: Date.now() + 10 * MIN, tries: 0, data: JSON.stringify({ nonce, verifier, name, ...(url.searchParams.get('apagar')==='1'&&{deleting:true}) }) }); await settle(); cookie(r, `${CK}=${bind}; Max-Age=600; SameSite=${secure && p.form ? 'None' : 'Lax'}`); return go(r, `${p.auth}?${new URLSearchParams({ client_id: p.id, redirect_uri: redirect, response_type: 'code', scope: p.scope, state, nonce, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', ...(p.form && { response_mode: 'form_post' }) })}`); }
    let deleting=false;const f = q.method === 'POST' ? new URLSearchParams(await body(q, 20_000)) : url.searchParams, row = vault.codes.get(`ida:${f.get('state')}`), bind = cookies(q)[CK]; cookie(r, `${CK}=; Max-Age=0; SameSite=Lax`);
    try { if (!row || row.until < Date.now() || !bind || row.hash !== await digest(bind) || !f.get('code')) throw new Error('estado'); if (!vault.codes.has(row.id)) throw new Error('estado'); vault.codes.del(row.id); const d = JSON.parse(row.data!) as { nonce: string; verifier: string; name: string; deleting?:boolean }; deleting=d.deleting===true; if (d.name !== name) throw new Error('fornecedor'); const who = await ext.exchange(p, f.get('code')!, d.verifier, redirect, d.nonce); let full = who.name; if (!full && f.get('user')) { const n = (JSON.parse(f.get('user')!) as { name?: { firstName?: string; lastName?: string } }).name; full = [n?.firstName, n?.lastName].filter(Boolean).join(' '); } const v = await external(authEnv(q, r), name, who.sub, who.email, full); await settle(); return go(r, 'register' in v ? (deleting?'/entrar?erro=semconta&apagar=1':`/entrar?novo=${v.register}&nome=${encodeURIComponent(v.name ?? '')}`) : 'need' in v ? `/entrar?codigo=${v.flow}${deleting?'&apagar=1':''}` : deleting?'/apagar-conta':'/'); } catch { if (!cfg.production) console.warn('entrada social falhou'); return go(r, `/entrar?erro=social${deleting?'&apagar=1':''}`); }
  }

  // ---------- site ----------
  type Asset = { type: string; raw: Buffer; br?: Buffer; gz?: Buffer; tag: string; keep: boolean }; const assets = new Map<string, Asset>();
  const scan = (d: string) => { for (const n of readdirSync(d)) { const p=join(d,n), name=relative(cfg.web,p).replaceAll('\\','/'), st=lstatSync(p); if(st.isSymbolicLink())continue; if(st.isDirectory()){if(name==='assets'||name==='fonts')scan(p);continue;} if(!st.isFile()||!publicArtifact(name))continue; const type=TYPES[extname(n)]??'application/octet-stream', raw=/\.(html|xml|txt)$/.test(n)?Buffer.from(readFileSync(p,'utf8').replaceAll('%SITE%',origin)):readFileSync(p), text=/text|json|svg|javascript/.test(type); assets.set(`/${name}`,{type,raw,tag:`"${createHash('sha1').update(raw).digest('base64url')}"`,keep:name.startsWith('assets/'),...(text&&raw.length>900&&{br:brotliCompressSync(raw,{params:{[constants.BROTLI_PARAM_QUALITY]:9}}),gz:gzipSync(raw)})}); } }; if(existsSync(cfg.web))scan(cfg.web);
  const CSP = `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://tile.openstreetmap.org; media-src 'self' blob:; connect-src 'self' ${origin.replace(/^http/, 'ws')}; font-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'; frame-src 'none'; require-trusted-types-for 'script'; trusted-types lusorae${secure ? '; upgrade-insecure-requests' : ''}`;
  // Endereços desativados confirmados, sem prefixos nem correspondência parcial.
  const DECOYS = new Set(['/wp-login.php','/wp-admin','/wp-admin/','/xmlrpc.php','/wordpress','/.env','/.env.local','/.env.production','/.git/config','/config.php','/phpinfo.php','/phpmyadmin','/pma','/administrator','/admin.php','/.htaccess','/server-status','/actuator/health','/vendor/phpunit/phpunit/src/Util/PHP/eval-stdin.php','/aws/credentials','/backup.sql','/database.sql','/shell.php','/cgi-bin/','/boaform/admin/formLogin']);
  const retiredPages = new Set([
    '/editions', '/database/characters', '/legal/privacy',
    '/legal/terms', '/guides/feature-roundup-source-guide', '/vice-city',
    '/legal/copyright', '/wiki/glossary', '/map/location/catalan-key',
    '/wiki/help', '/map/vice-city', '/database/radio',
    '/wiki/special', '/wiki/discover', '/news/leonida-the-state-before-the-map',
    '/news/trailer-2-full-analysis', '/news/tgg-rockstar-north-preview-record', '/news/two-editions-one-source-checklist',
    '/news/thirty-frames-and-a-map-three-times-over', '/guides/vice-city-districts-primer', '/database',
    '/database/world', '/legal/community', '/directory',
    '/wiki/statistics', '/sources', '/screenshots',
    '/news/claims-leaks-and-source-boundaries',
  ]);
  // Endereços-isco: ninguém real os visita, só robôs à procura de falhas conhecidas. Respondem 404 e dão sinal ao painel, sem guardar quem foi.
  const isDecoy = (path: string) => DECOYS.has(path) || /^\/(\.git|\.svn|\.aws|\.ssh)(\/|$)/.test(path) || /\.(?:env|sql|bak|pem|key)$/i.test(path);
  function site(q: IncomingMessage, r: ServerResponse, path: string) {
    if ((q.method === 'GET' || q.method === 'HEAD') && isDecoy(path)) { watch.probe(); r.writeHead(404, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' }); r.end(q.method === 'HEAD' ? undefined : 'Não há nada aqui.'); return; }
    if ((q.method === 'GET' || q.method === 'HEAD') && retiredPages.has(path)) { r.writeHead(410, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' }); r.end(q.method === 'HEAD' ? undefined : 'Esta página já não está disponível.'); return; }
    const own = assets.get(path) ?? assets.get(`${path.replace(/\/+$/, '')}.html`), a = privatePath(path) ? undefined : own ?? (/^\/(assets|fonts)\//.test(path) || /^\/[^/]+\.[a-z0-9]{1,8}$/i.test(path) ? undefined : assets.get('/index.html')); if (!a || (q.method !== 'GET' && q.method !== 'HEAD')) { r.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); r.end('Não encontrado'); return; }
    const head: Record<string, string> = { 'content-type': a.type, etag: a.tag, 'cache-control': a.keep ? 'public, max-age=31536000, immutable' : 'no-cache', vary: 'accept-encoding', /** O que pede conta não aparece nos motores de busca. */ ...(!own && path !== '/' && { 'x-robots-tag': 'noindex' }) }; if (q.headers['if-none-match'] === a.tag) { r.writeHead(304, head); r.end(); return; } const ae = String(q.headers['accept-encoding'] ?? ''), out = a.br && /\bbr\b/.test(ae) ? (head['content-encoding'] = 'br', a.br) : a.gz && /\bgzip\b/.test(ae) ? (head['content-encoding'] = 'gzip', a.gz) : a.raw; r.writeHead(200, { ...head, 'content-length': String(out.length) }); r.end(q.method === 'HEAD' ? undefined : out);
  }
  // A raiz normal mantém as duas representações fora de qualquer cache.
  async function publicHome(q:IncomingMessage,r:ServerResponse,path:string){
    if(!publicRoot||path!=='/'||(q.method!=='GET'&&q.method!=='HEAD'))return false;
    r.setHeader('vary','Cookie');r.setHeader('cache-control','no-store');r.setHeader('x-robots-tag','noindex, nofollow');
    try{
      const logged=await rootSession(vault,tokens(q)[0],user=>{const current=db.users.get(user);return !!current&&current.status!=='desativada';});
      const bytes=logged?assets.get('/index.html')?.raw:await publishedLanding(publicRoot,cfg.production);
      if(!bytes)throw Error('Página indisponível.');
      if(!logged){r.setHeader('content-security-policy',LANDING_CSP);r.setHeader('referrer-policy','no-referrer');r.setHeader('permissions-policy','camera=(), microphone=(), geolocation=(), display-capture=(), payment=()');}
      r.writeHead(200,{'content-type':'text/html; charset=utf-8','content-length':String(bytes.length)});
      r.end(q.method==='HEAD'?undefined:bytes);return true;
    }catch{
      r.setHeader('content-security-policy',LANDING_CSP);r.setHeader('referrer-policy','no-referrer');
      r.writeHead(503,{'content-type':'text/plain; charset=utf-8','retry-after':'5'});
      r.end(q.method==='HEAD'?undefined:'Entrada temporariamente indisponível. Tenta novamente.');return true;
    }
  }
  let draining = false, stopping: Promise<void> | undefined;
  const inflight = new Set<Promise<void>>();
  const track=(pending:Promise<void>)=>{inflight.add(pending);void pending.then(()=>inflight.delete(pending),()=>inflight.delete(pending));};
  const server = http.createServer((q, r) => {
    const t0 = performance.now(); if (q.url?.startsWith('/api/')) r.on('finish', () => beatOf(performance.now() - t0, r.statusCode));
    const pending = (async () => {
      r.setHeader('content-security-policy',CSP);r.setHeader('x-content-type-options','nosniff');r.setHeader('x-frame-options','DENY');r.setHeader('referrer-policy','strict-origin-when-cross-origin');r.setHeader('permissions-policy','camera=(self), microphone=(self), geolocation=(self), display-capture=(self), payment=()');r.setHeader('cross-origin-opener-policy','same-origin');r.setHeader('cross-origin-resource-policy','same-origin');r.setHeader('cache-control','no-store');
      // Uma ligação keep-alive existente não concede entrada após iniciar a paragem.
      if(draining){r.setHeader('connection','close');r.setHeader('retry-after','5');json(r,503,{error:'O serviço está a reiniciar. Tenta novamente.',code:'servidor'});return;}
      try {
        const {url,path}=requestTarget(q.url,origin), tls=secureTransport(q,cfg);
        if(secure&&!tls){if(q.method==='GET'||q.method==='HEAD'){r.writeHead(308,{location:`${origin}${url.pathname}${url.search}`});r.end();return;}throw new Fault('Usa uma ligação HTTPS segura.','proibido');}
        if(secure)r.setHeader('strict-transport-security','max-age=31536000');
        if(!accepting){
          // A sonda de compilação continua a poder verificar a página estática.
          if(path==='/entrar'&&(q.method==='GET'||q.method==='HEAD'))return site(q,r,path);
          r.setHeader('retry-after','5');
          if(path==='/saude'&&(q.method==='GET'||q.method==='HEAD'))return json(r,503,{ok:false,staged:true});
          return json(r,503,{error:'O serviço está a atualizar. Tenta novamente.',code:'servidor'});
        }
        if(path==='/transparencia.json' && q.method==='GET') return json(r,200,annualReport(ctx()));
        if(path==='/saude'){if(q.method!=='GET'&&q.method!=='HEAD')throw new Fault('Método inválido.');return json(r,200,{ok:true});}
        if(path.startsWith('/api/'))return await api(q,r,path,url);
        if(path.startsWith('/media/')){if(q.method!=='GET'&&q.method!=='HEAD'){r.writeHead(405,{allow:'GET, HEAD'});r.end();return;}hit(`media-ip:${ipOf(q)}`,2400,MIN);return await media(q,r,path.slice(7));}
        if(publicRoot&&path==='/'&&await publicHome(q,r,path))return;
        return site(q,r,path);
      } catch(e) { if(r.headersSent){r.destroy();return;}const f=e instanceof Fault?e:e instanceof SyntaxError||e instanceof URIError?new Fault('Alguma coisa não bateu certo. Tenta outra vez.'):undefined;if(!f){const ref=token(9);r.setHeader('x-ref',ref);console.error('Falha HTTP interna',internalFault(e,q.url??'',ref));}if(f?.code==='limite')r.setHeader('retry-after','60');await settle();json(r,f?STATUS[f.code]:500,{error:f?.message??'Algo correu mal do nosso lado, desculpa. Tenta outra vez.',code:f?.code??'servidor'}); }

    })().catch(() => { console.error('Falha ao terminar pedido HTTP'); r.destroy(); });
    // Um cliente pode desligar-se antes de terminar uma operação assíncrona.
    // A ligação fechada por si só não prova que o motor terminou a escrita.
    track(pending);
  });
  // O nginx guarda as ligações paradas até 60 segundos. O Node tem de as guardar mais tempo: se as fechasse primeiro, um pedido que lá fosse a entrar nesse instante perdia-se num 502.
  server.requestTimeout = 5 * MIN; server.headersTimeout = 15_000; server.keepAliveTimeout = 75_000; server.maxHeadersCount = 100;

  // ---------- tempo real ----------
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 }), /* Quem já abriu o site antes desta versão lê só os assuntos; os outros sabem que é só a bolinha. */ presence = (u: string) => { const to = friendIds(ctx(u), u).filter((f) => live.has(f)); if (to.length) env.emit(to, { t: 'mudou', topics: ['people', 'chats'], id: 'presenca' }); };
  const connections = new Map<WebSocket,{user:string;session:string}>(), authorisedSocket=(w:WebSocket)=>{const c=connections.get(w),s=c&&vault.sessions.get(c.session),u=c&&db.users.get(c.user);return !!c&&!!s&&s.user===c.user&&sessionValid(s,Date.now())&&active(ctx(c.user),u)&&!adultBetaRestricted(ctx(c.user),u)&&!u.memorial;};
  const refuse=(socket:import('node:stream').Duplex,code:number,label:string)=>{beatOf(0,code);socket.end(`HTTP/1.1 ${code} ${label}\r\nConnection: close\r\n\r\n`);};
  server.on('upgrade',(q,socket,head)=>{track((async()=>{
    if(draining||!accepting){refuse(socket,503,'Service Unavailable');return;}
    const {path,url}=requestTarget(q.url,origin);if(path!=='/api/vivo'||url.search||!allowedOrigin(q)||(secure&&!secureTransport(q,cfg))){refuse(socket,401,'Unauthorized');return;}
    try{hit(`ws:${ipOf(q)}`,60,MIN);}catch{refuse(socket,429,'Too Many Requests');return;}
    const s=await sessionOf(vault,tokens(q)[0],Date.now()),u=s&&db.users.get(s.user);if(!s||!active(ctx(s.user),u)||adultBetaRestricted(ctx(s.user),u)||u.memorial){refuse(socket,401,'Unauthorized');return;}
    if(draining||!accepting){refuse(socket,503,'Service Unavailable');return;}
    if((bySession.get(s.id)?.size??0)>=4||(live.get(s.user)?.size??0)>=12||connections.size>=10000){refuse(socket,429,'Too Many Requests');return;}
    wss.handleUpgrade(q,socket,head,w=>connect(w,s.user,s.id));
  })().catch(()=>{socket.destroy();}));});
  function connect(w: WebSocket & { alive?: boolean }, me: string, session: string) {
    connections.set(w,{user:me,session}); const fresh = !live.has(me); clearTimeout(gone.get(me)); gone.delete(me); (live.get(me) ?? live.set(me, new Set()).get(me)!).add(w); (bySession.get(session) ?? bySession.set(session, new Set()).get(session)!).add(w); if (fresh) presence(me);
    w.alive = true; w.on('pong', () => { w.alive = true; }); w.on('message', () => { if(!authorisedSocket(w)){w.close(4001);return;}try{hit(`ws-msg:${me}`,60,MIN);w.alive=true;}catch{w.close(1008);}}); w.on('error', () => w.terminate());
    w.on('close', () => { connections.delete(w); bySession.get(session)?.delete(w); if (!bySession.get(session)?.size) bySession.delete(session); const l = live.get(me); l?.delete(w); if (l?.size) return; live.delete(me); if (db.users.has(me)) { db.users.patch(me, { seen: Date.now() }); presence(me); } if(!draining)gone.set(me, setTimeout(() => { gone.delete(me); dropFromRooms(ctx(me), me); void settle(); }, 20_000).unref()); void settle(); });
  }
  let nextReview=0;
  const beat = setInterval(() => { for (const w of wss.clients as Set<WebSocket & { alive?: boolean }>) { if (!authorisedSocket(w)) { w.close(4001); continue; } if (w.alive === false) { w.terminate(); continue; } w.alive = false; w.ping(); } }, 25_000), clock = setInterval(() => { if(!accepting)return; tick(as(ctx(), 'sistema')); recoveryDelivery.flush();
    if(process.env.LARGO_INACTIVE_CLEANUP==='1' && cfg.smtp && Date.now()>=nextReview){
      nextReview=Date.now()+86400000;
      void inactiveAccounts(as(ctx(),'sistema'),vault,deliver).then(settle).catch(()=>console.error('Falha na revisão de contas inativas.'));
    }
    sweepVault(vault, Date.now()); void room(); void sweepFiles(); void reservedAlerts.tick(as(ctx(),'sistema')).catch(()=>console.error('Falha na fila reservada de alertas.')); void settle(); }, 15_000);
  // A primeira escrita do candidato só acontece após o marcador de ativação.
  // O modo normal mantém a inicialização anterior, antes de abrir o socket.
  let activation:Promise<void>|undefined;
  const activate=()=>{
    if(draining||activation||!releaseReady())return activation;
    released=true;
    activation=(async()=>{
      // Abre-se só aqui, quando o processo anterior já largou os dados: dois a escrever no mesmo diário estragavam-no.
      if(eraseCfg){
        try{diary=apagados(eraseCfg,db,vault.kv);}catch(e){console.error((e as Error).message);throw e;}
        const n=diary.replay(as(ctx(),'sistema'),(u)=>{closeSessions(vault,u);},(u)=>{purge(vault,u);});
        if(n.contas||n.conteudos||n.bloqueios)console.warn(`Reposto o que se tinha apagado ou fechado depois da cópia: ${n.contas} contas, ${n.conteudos} conteúdos, ${n.bloqueios} bloqueios.`);
      }
      inicia(vault.kv,Date.now()); await settle(); await acabaTroca(db,vault.kv,files); varreRestos();
      for(const m of db.roomMembers.all())dropFromRooms(ctx(m.user),m.user);
      await settle();
      if(!draining){void reservedAlerts.tick(as(ctx(),'sistema')).catch(()=>console.error('Falha na fila reservada de alertas.'));accepting=true;}
    })();
    return activation;
  };
  if(!cfg.releaseStage||releaseReady())await activate();
  await warmLoginDummy(ext.hash);
  await new Promise<void>((ok, no) => { server.once('error', no); server.listen({port:cfg.port,host:cfg.bindHost}, () => ok()); });
  const activationPoll=cfg.releaseStage&&!accepting?setInterval(()=>{
    if(accepting){clearInterval(activationPoll);return;}
    void activate()?.catch(()=>{console.error('Falha na ativação da versão aprovada.');process.exit(1);});
  },250).unref():undefined;
  // O que foi publicado antes de haver verificação vê-se aos poucos, quando ninguém está à espera. Um de cada vez.
  const seen=new Set<string>();let revising:Promise<void>|undefined;
  const revise=nudez&&setInterval(()=>{
    if(revising||draining||!accepting)return;const m=porRever(ctx(),seen);if(!m)return;seen.add(m.id);
    revising=espreita(ctx(),new Set([m.id])).then(()=>{reveAntigo(as(ctx(),'sistema'),m.id);return settle();}).catch(()=>console.error('Falha ao rever um ficheiro antigo.')).finally(()=>{revising=undefined;});
  },cfg.reviseEvery??20_000).unref();
  // As cópias leves dos vídeos fazem-se pela mesma ordem de ideias: uma de cada vez, sem ninguém à espera.
  const tried=new Set<string>();let easing:Promise<void>|undefined;
  const ease=ffmpeg?setInterval(()=>{
    if(easing||revising||draining||!accepting)return;
    // Primeiro, os vídeos e áudios antigos que ainda trazem os dados do aparelho.
    const old=porLimpar(db,vault.kv);if(old){easing=limpaAntigo(ffmpeg,db,vault.kv,files,old,settle,halted.signal).then((ok)=>{if(!ok&&!draining)console.error('Um ficheiro antigo ficou por limpar.');}).catch(()=>{if(!draining)console.error('Falha ao trocar um ficheiro antigo pela cópia limpa.');}).finally(()=>{easing=undefined;});return;}
    const m=porAliviar(db,tried);if(!m)return;tried.add(m.id);
    easing=alivia(ffmpeg,files,m,halted.signal).then(async(leve)=>{if(!db.media.has(m.id)){await files.drop([leveId(m.id)]);return;}db.media.patch(m.id,{leve});await settle();}).catch(()=>{if(!draining)console.error('Falha ao fazer a cópia leve de um vídeo.');}).finally(()=>{easing=undefined;});
  },cfg.reviseEvery??20_000).unref():undefined;
  function stop():Promise<void>{
    if(stopping)return stopping;
    draining=true;
    clearInterval(beat);clearInterval(clock);if(revise)clearInterval(revise);if(ease)clearInterval(ease);halted.abort();clearInterval(activationPoll);gone.forEach(t=>clearTimeout(t));gone.clear();
    // Node >=22: close deixa terminar os pedidos ativos e rejeita novas ligações.
    // closeAllConnections interromperia pedidos já em curso.
    const httpClosed=new Promise<void>((ok,no)=>server.close(e=>e?no(e):ok()));
    stopping=(async()=>{
      await Promise.all([
        httpClosed,
        reservedAlerts.stop().catch(()=>console.error('Falha na fila reservada de alertas.')),
        ...[...wss.clients].map(c=>new Promise<void>(ok=>{
          const force=setTimeout(()=>c.terminate(),300).unref();
          c.once('close',()=>{clearTimeout(force);ok();});c.close(1012);
        })),
      ]);
      await Promise.all(inflight);await revising;await easing;
      await activation;
      await settle();closed=true;await eyes?.close();await store.close();
    })();
    return stopping;
  }
  return { db, vault, settle, address: (server.address() as { address: string }).address, port: (server.address() as { port: number }).port, stop };
}
