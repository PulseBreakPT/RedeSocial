import { TERMS } from '../core/terms';
// @vitest-environment node
import { readFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { request } from 'node:http';
import { crc32 } from 'node:zlib';
import { digest, totp } from '../core/auth';
import { start } from './app';
import { config } from './config';
import { internal } from './services';

// Tests use synthetic records; never point them at a remote or production database.
if (process.env.TEST_DATABASE_URL) { const u = new URL(process.env.TEST_DATABASE_URL); if (!['localhost','127.0.0.1','[::1]'].includes(u.hostname) || u.pathname !== '/largo_test') throw Error('Base descartável local largo_test obrigatória.'); }
const dir = mkdtempSync(join(tmpdir(), 'rede-')), ORIGIN = 'http://rede.test', mails: { to: string; body: string }[] = [], cfg = { ...config, port: 0, bindHost: '127.0.0.1', url: ORIGIN, dir, media: join(dir, 'media'), web: join(dir, 'web'), limits: false, allowFirstAdmin:true, maxUpload: 3_000_000, database: process.env.TEST_DATABASE_URL, mediaInDb: !!process.env.TEST_DATABASE_URL };
const forecasts: string[] = [], aiRequests: string[] = [], previewWaits=new Map<string,()=>Promise<void>>();
let adminRecovery:string[]=[];
const opt = { deliver: async (to: string, _s: string, body: string) => { mails.push({ to, body }); }, preview: async (url: string) => {await previewWaits.get(url)?.();return {url,title:'Como se vai chamar',site:'site'};}, ai: async (_system:string, input:string) => { aiRequests.push(input); return 'resposta'; }, weather: async (city: string) => { forecasts.push(city); return { city, lost: true as const }; } };
let app: Awaited<ReturnType<typeof start>>; const base = () => `http://127.0.0.1:${app.port}`, code = (to: string) => /Código: (\d{6})/.exec(mails.filter((m) => m.to === to && /Código: \d{6}/.test(m.body)).at(-1)!.body)![1]!;
function browser(origin: string | null = ORIGIN) {
  let jar = ''; const send = async (path: string, init: RequestInit = {}) => { const r = await fetch(base() + path, { redirect: 'manual', ...init, headers: { ...(origin && { origin }), cookie: jar, ...init.headers as Record<string, string> } }); for (const c of r.headers.getSetCookie()) jar = c.split(';')[0]!; return r; };
  const post = async (path: string, body?: unknown) => { const r = await send(path, { method: 'POST', headers: {'content-type':'application/json'}, body: JSON.stringify(body ?? null) }), j = await r.json(); if (!r.ok) throw Object.assign(new Error(j.error), { status: r.status }); return j; };
  return { send, auth: (n: string, i?: unknown) => post(`/api/auth/${n}`, i), rpc: (n: string, i?: unknown) => post(`/api/rpc/${n}`, i), post, jar: () => jar, live: (o = ORIGIN) => { const w = new WebSocket(`${base().replace('http', 'ws')}/api/vivo`, { headers: { cookie: jar }, origin: o }), got: { t: string }[] = []; w.on('message', (m) => got.push(JSON.parse(String(m)))); return { w, got, open: new Promise((ok, no) => { w.on('open', ok); w.on('error', no); }) }; } };
}
const until = async (f: () => unknown) => { for (let i = 0; i < 100; i++) { if (await f()) return; await new Promise((r) => setTimeout(r, 20)); } throw new Error('não aconteceu'); }, join2 = async (h: string) => { const b = browser(); await b.auth('register', { termsVersion:TERMS, name: `Pessoa ${h}`, handle: h, birth: '1990-01-01', contact: `${h}@mail.pt`, password: `segredo-forte-fiavel-${h}` }); return { ...b, id: (await b.auth('state')).me as string }; };
beforeAll(async () => { mkdirSync(cfg.web); for (const [n, v] of [['index.html', 'moldura'], ['ajuda.html', '<link rel="canonical" href="%SITE%/ajuda">'], ['apagar-conta.html','<link rel="canonical" href="%SITE%/apagar-conta"><h1>Apagar conta Lusorae</h1>'], ['robots.txt', 'Sitemap: %SITE%/sitemap.xml'], ['sitemap.xml', '<loc>%SITE%/ajuda</loc>']] as const) writeFileSync(join(cfg.web, n), v); app = await start(cfg, opt); }); afterAll(async () => { await app.stop(); rmSync(dir, { recursive: true }); });

it('guarda as ligações paradas mais tempo do que o nginx (60 s), para nenhum pedido se perder num 502',async()=>{const r=await fetch(base()+'/saude');expect(r.status).toBe(200);expect(Number(/timeout=(\d+)/.exec(r.headers.get('keep-alive')??'')?.[1])).toBeGreaterThan(60);});
it('liga explicitamente ao loopback e recusa um endereço de bind inválido',async()=>{expect(app.address).toBe('127.0.0.1');await expect(start({...cfg,bindHost:'example.invalid'},opt)).rejects.toThrow(/LARGO_BIND_HOST/);});

describe('contas', () => {
  it('regista, sai, entra, e a primeira conta administra', async () => {
    const a = await join2('ana'); expect((await a.rpc('getMe')).role).toBe('admin'); await a.auth('logout'); await expect(a.rpc('getMe')).rejects.toMatchObject({ status: 401 }); await expect(a.auth('login', { who: 'ana', password: 'errada123' })).rejects.toMatchObject({ status: 403 }); await a.auth('login', { who: 'ANA@mail.pt', password: 'segredo-forte-fiavel-ana' }); expect((await a.rpc('getMe')).handle).toBe('ana'); expect(JSON.stringify(app.vault.creds.all())).not.toContain('segredo-forte-fiavel-ana'); expect(JSON.stringify(app.vault.sessions.all())).not.toContain(a.jar().split('=')[1]);
    await expect(join2('ana')).rejects.toThrow(/já/i); await expect(browser().auth('register', { termsVersion:TERMS, name: 'Eva', handle: 'evaa', birth: '1990-01-01', contact: 'eva@mail.pt', password: '12345678' })).rejects.toThrow(/adivinha/);
    // Comprida mas óbvia: o servidor recusa pelo que lá está escrito, não só pelo tamanho.
    await expect(browser().auth('register', { termsVersion:TERMS, name: 'Eva', handle: 'evaa', birth: '1990-01-01', contact: 'eva@mail.pt', password: 'lusorae123456789' })).rejects.toThrow(/adivinha/);
  });
  it('campos extra do cliente, cabeçalhos e pedidos anónimos não atribuem nem simulam administração',async()=>{
    const b=browser(),admin=app.db.users.by('handle','ana')[0]!.id,
      fields={role:'admin',staffRoles:['preset-admin'],staffVerified:true,staffScope:admin,admin:true,verified:true,user:admin};
    const answer=await b.auth('register',{termsVersion:TERMS,name:'Teste autorização',handle:'spoofstaff',birth:'1990-01-01',contact:'spoofstaff@example.invalid',password:'segredo-sintetico-987',...fields});
    expect(app.db.users.get(answer.user)).toMatchObject({role:'pessoa',verified:false});
    expect(app.db.users.get(answer.user)?.staffRoles).toBeUndefined();
    await b.rpc('updateProfile',{bio:'Teste',...fields});
    expect((await b.rpc('getMe')).role).toBe('pessoa');
    await expect(b.rpc('getPanel',{days:7,...fields})).rejects.toMatchObject({status:403});
    await expect(b.rpc('setRole',{...fields,who:answer.user,role:'admin'})).rejects.toMatchObject({status:403});
    const body=JSON.stringify({...fields,who:answer.user,role:'admin'});
    const anonymous=await browser().send('/api/rpc/setRole',{method:'POST',headers:{'content-type':'application/json','x-largo-account':admin,'x-role':'admin'},body});expect(anonymous.status).toBe(401);
    const forged=await b.send('/api/rpc/setRole',{method:'POST',headers:{'content-type':'application/json','x-largo-account':admin,'x-role':'admin'},body});expect(forged.status).toBe(409);
    expect(app.db.users.get(answer.user)?.role).toBe('pessoa');
  });
  it('o painel exige uma sessão de autenticação reforçada e não apenas ser administrador', async () => {
    const a=browser(); await a.auth('login',{who:'ana',password:'segredo-forte-fiavel-ana'}); await expect(a.rpc('getPanel',{days:7})).rejects.toMatchObject({status:403});
    const {key}=await a.auth('totpStart',{proof:'segredo-forte-fiavel-ana'}); const {codes}=await a.auth('totpOn',{code:await totp(key,Math.floor(Date.now()/30000))}); adminRecovery=codes;
    expect((await a.rpc('getPanel',{days:7})).people).toBeGreaterThan(0);
    const b=browser(),r=await b.auth('login',{who:'ana',password:'segredo-forte-fiavel-ana'}); expect(r.need).toBe('codigo'); await expect(b.rpc('getPanel',{days:7})).rejects.toMatchObject({status:401});
    await b.auth('second',{flow:r.flow,code:codes[0]}); expect((await b.rpc('getPanel',{days:7})).people).toBeGreaterThan(0);
  });
  it('confirma o email, entra com código e recupera a palavra-passe', async () => {
    const b = await join2('bia'); await until(() => mails.some((m) => m.to === 'bia@mail.pt')); await b.auth('contactConfirm', { to: 'bia@mail.pt', code: code('bia@mail.pt') }); expect((await b.auth('security')).emailOk).toBe(true); const c = browser(); await c.auth('sendCode', { to: 'bia@mail.pt', why: 'entrar' }); expect(app.vault.codes.get('entrar:bia@mail.pt')?.hash).not.toBe(await digest(`entrar:bia@mail.pt:${code('bia@mail.pt')}`)); await expect(c.auth('loginCode', { to: 'bia@mail.pt', code: '000000' })).rejects.toThrow(/não está certo/); await c.auth('loginCode', { to: 'bia@mail.pt', code: code('bia@mail.pt') }); expect((await c.rpc('getMe')).handle).toBe('bia'); await expect(c.auth('loginCode', { to: 'bia@mail.pt', code: code('bia@mail.pt') })).rejects.toThrow(/válido/);
    const n = mails.length; expect(await c.auth('sendCode', { to: 'ninguem@mail.pt', why: 'recuperar' })).toEqual({ to: 'ninguem@mail.pt' }); expect(mails).toHaveLength(n); const d = browser(); await d.auth('sendCode', { to: 'bia@mail.pt', why: 'recuperar' }); await d.auth('reset', { to: 'bia@mail.pt', code: code('bia@mail.pt'), password: 'nova-segura-mais-longa-1' }); await expect(b.rpc('getMe')).rejects.toMatchObject({ status: 401 });
  });
  it('códigos públicos incorretos, inexistentes e expirados têm a mesma resposta e limite temporal',async()=>{
    const a=await join2('coduniforme'),b=browser();
    await a.auth('contactConfirm',{to:'coduniforme@mail.pt',code:code('coduniforme@mail.pt')});
    for(const [op,why] of [['loginCode','entrar'],['reset','recuperar']] as const){
      const to='coduniforme@mail.pt';await b.auth('sendCode',{to,why});const real=code(to),bad=real==='000000'?'111111':'000000';
      const call=async(to:string,code:string)=>{const at=performance.now(),res=await b.send('/api/auth/'+op,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({to,code,...(op==='reset'&&{password:'outra-palavra-passe-forte-987'})})}),data=await res.json();return {status:res.status,data,ms:performance.now()-at};};
      const missing=await call('inexistente@mail.pt',bad),pending=await call(to,bad);
      app.vault.codes.patch(why+':'+to,{until:Date.now()-1});const expired=await call(to,real);
      for(const result of [pending,expired])expect({status:result.status,data:result.data}).toEqual({status:missing.status,data:missing.data});
      for(const result of [missing,pending,expired])expect(result.ms).toBeGreaterThanOrEqual(220);
    }
    expect((await a.rpc('getMe')).handle).toBe('coduniforme');
  });
  it('login e recuperação uniformizam respostas e limitam diferenças de tempo em contas desconhecidas e bloqueadas',async()=>{
    const a=await join2('uniforme'),b=browser();
    await a.auth('contactConfirm',{to:'uniforme@mail.pt',code:code('uniforme@mail.pt')});
    const call=async(name:string,input:unknown)=>{const at=performance.now(),res=await b.send('/api/auth/'+name,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(input)}),data=await res.json();return {status:res.status,data,ms:performance.now()-at};};
    const known=await call('login',{who:'uniforme@mail.pt',password:'errada'}),missing=await call('login',{who:'ausente@mail.pt',password:'errada'});
    app.vault.creds.patch(a.id,{locked:Date.now()+900000});const locked=await call('login',{who:'uniforme@mail.pt',password:'errada'});
    for(const result of [missing,locked])expect({status:result.status,data:result.data}).toEqual({status:known.status,data:known.data});
    for(const result of [known,missing,locked])expect(result.ms).toBeGreaterThanOrEqual(550);
    for(const to of ['uniforme@mail.pt','ausente@mail.pt']){const result=await call('sendCode',{to,why:'recuperar'});expect({status:result.status,data:result.data}).toEqual({status:200,data:{to}});expect(result.ms).toBeGreaterThanOrEqual(220);}
  });
  it('a identidade oficial é reservada na API de registo, consulta e perfil',async()=>{
    const b=browser(),state=await b.auth('state');
    for(const handle of ['LuSoRaE',' Lusorae.PT ','LARGO']){
      expect(await b.auth('tryHandle',{handle})).toEqual({free:false,ideas:[]});
      await expect(b.auth('register',{termsVersion:TERMS,name:'Teste marca',handle,birth:'1990-01-01',contact:'marca-sintetica@example.invalid',password:'credencial-sintetica-987'})).rejects.toThrow(/já está em uso/);
    }
    expect((await b.auth('state')).me).toBe(state.me);
    const a=await join2('marca_teste');
    await expect(a.rpc('updateProfile',{handle:'LUSORAE'})).rejects.toThrow(/já está em uso/);
    expect((await a.rpc('getMe')).handle).toBe('marca_teste');
    expect(await b.auth('tryHandle',{handle:'lusorae_fan'})).toEqual({free:true,ideas:[]});
  });
  it('diz se o nome está livre antes de criar a conta', async () => { await join2('nuno'); const b = browser(); expect(await b.auth('tryHandle', { handle: 'nuno_livre' })).toEqual({ free: true, ideas: [] }); const r = await b.auth('tryHandle', { handle: 'NUNO' }); expect(r.free).toBe(false); expect(r.ideas).toHaveLength(3); for (const h of r.ideas) expect((await b.auth('tryHandle', { handle: h })).free).toBe(true); });
  it('dois passos: liga, exige o código, não aceita o mesmo duas vezes, e há códigos de recurso', async () => {
    const a = await join2('tito'), { key } = await a.auth('totpStart', { proof: 'segredo-forte-fiavel-tito' }), step = () => Math.floor(Date.now() / 30000); await expect(a.auth('totpStart', { proof: 'nao' })).rejects.toThrow(/certa/); const now = await totp(key, step()), { codes } = await a.auth('totpOn', { code: now }), b = browser(), r = await b.auth('login', { who: 'tito', password: 'segredo-forte-fiavel-tito' }); expect(r.need).toBe('codigo'); await expect(b.rpc('getMe')).rejects.toMatchObject({ status: 401 }); await expect(b.auth('second', { flow: r.flow, code: now })).rejects.toThrow(); await b.auth('second', { flow: r.flow, code: codes[0] }); expect((await b.rpc('getMe')).handle).toBe('tito'); expect((await b.auth('security')).recovery).toBe(9);
  });
  it('várias contas no mesmo navegador, trocar e terminar sessões', async () => { const a = await join2('um1'); await a.auth('register', { termsVersion:TERMS, name: 'Dois', handle: 'dois', birth: '1990-01-01', contact: 'dois@mail.pt', password: 'segredo-forte-fiavel-dois' }); const st = await a.auth('state'); expect(st.accounts.map((k: { handle: string }) => k.handle)).toEqual(['dois', 'um1']); await a.auth('switchTo', { user: a.id }); expect((await a.rpc('getMe')).handle).toBe('um1'); const o = browser(); await o.auth('login', { who: 'um1', password: 'segredo-forte-fiavel-um1' }); await o.auth('revoke', {}); await expect(a.rpc('getMe')).rejects.toMatchObject({ status: 401 }); });
  it('desativar fecha todas as sessões HTTP e WebSocket sem reativar tokens antigos',async()=>{
    const a=await join2('pausa_teste'),b=browser();
    await b.auth('login',{who:'pausa_teste',password:'segredo-forte-fiavel-pausa_teste'});
    const sa=a.live(),sb=b.live();await Promise.all([sa.open,sb.open]);
    const closed=(w:WebSocket)=>new Promise<number>(resolve=>w.once('close',code=>resolve(code)));
    const ca=closed(sa.w),cb=closed(sb.w);
    await a.rpc('deactivate',undefined);
    expect(await Promise.all([ca,cb])).toEqual([4001,4001]);
    expect(app.db.users.get(a.id)?.status).toBe('desativada');
    expect(app.vault.sessions.by('user',a.id)).toEqual([]);
    await expect(b.rpc('getMe')).rejects.toMatchObject({status:401});
    expect((await b.auth('state')).me).toBeUndefined();
    const logout=await a.send('/api/auth/logout',{method:'POST',headers:{'content-type':'application/json','x-largo-account':a.id},body:'{}'});
    expect(logout.status).toBe(200);
    const c=browser();await c.auth('login',{who:'pausa_teste',password:'segredo-forte-fiavel-pausa_teste'});
    expect((await c.rpc('getMe')).handle).toBe('pausa_teste');
    await expect(b.rpc('getMe')).rejects.toMatchObject({status:401});
  });
  it('pedido RPC em receção não sobrevive à revogação da sessão nem da prova administrativa',async()=>{
    const a=await join2('devagar'),stream=(path:string,body:string)=>{
      let finish!: (data?:string)=>void;
      const response=new Promise<{status:number;body:string}>((ok,no)=>{
        const req=request(base()+path,{method:'POST',headers:{origin:ORIGIN,cookie:a.jar(),'content-type':'application/json','content-length':Buffer.byteLength(body)}},r=>{let out='';r.setEncoding('utf8');r.on('data',t=>out+=t);r.on('end',()=>ok({status:r.statusCode!,body:out}));});
        req.on('error',no);req.setTimeout(3000,()=>req.destroy(new Error('tempo do ensaio excedido')));req.write(body.slice(0,1));finish=()=>req.end(body.slice(1));
      });
      return {response,finish};
    };
    const get=()=>app.vault.sessions.by('user',a.id)[0]!;
    const seen=Date.now()-2*3600000;
    app.vault.sessions.patch(get().id,{seen});
    const result=stream('/api/rpc/publish',JSON.stringify({text:'Não pode ser publicado depois de sair',audience:'amigos',media:[]}));
    await until(()=>get().seen>seen);
    await a.auth('logout');result.finish();expect((await result.response).status).toBe(401);
    expect(app.db.posts.by('author',a.id)).toHaveLength(0);
    await a.auth('login',{who:'devagar',password:'segredo-forte-fiavel-devagar'});
    app.db.users.patch(a.id,{role:'admin'});app.vault.creds.patch(a.id,{totpOn:true});
    const sid=get().id;app.vault.sessions.patch(sid,{seen,staffProof:true,staffProofAt:Date.now()});
    const admin=stream('/api/rpc/getPanel',JSON.stringify({days:7}));
    await until(()=>get().seen>seen);
    app.vault.sessions.patch(sid,{staffProof:undefined,staffProofAt:undefined});
    admin.finish();expect((await admin.response).status).toBe(403);
  });
  it('grupo inacessível não desencadeia pré-visualização externa',async()=>{
    const a=await join2('previewsemgrupo'),link='https://example.invalid/semgrupo';let arrived=false;
    previewWaits.set(link,async()=>{arrived=true;});
    try {await expect(a.rpc('publish',{text:'Publicação '+link,audience:'amigos',media:[],group:'g-inexistente'})).rejects.toThrow();expect(arrived).toBe(false);}
    finally{previewWaits.delete(link);}
  });
  it('publicação em espera por pré-visualização não escreve depois de sessão retirada',async()=>{
    const a=await join2('previewlento'),link='https://example.invalid/sintetico';let arrived=false,release!:()=>void;
    const wait=new Promise<void>(ok=>{release=ok;});
    previewWaits.set(link,()=>{arrived=true;return wait;});
    const sending=a.rpc('publish',{text:'Publicação a aguardar '+link,audience:'amigos',media:[]});
    try {await until(()=>arrived);await a.auth('logout');release();await expect(sending).rejects.toMatchObject({status:401});expect(app.db.posts.by('author',a.id)).toHaveLength(0);}
    finally{release();previewWaits.delete(link);await sending.catch(()=>{});}
  });
  it('recusa outra origem, pedidos sem origem e corpos inválidos', async () => { const a = await join2('orig'), cookie = a.jar(), hit = (origin: string | undefined, body = 'null') => fetch(`${base()}/api/rpc/getMe`, { method: 'POST', headers: { cookie, 'content-type':'application/json', ...(origin && { origin }) }, body }); expect((await hit('https://mau.pt')).status).toBe(403); expect((await hit(undefined)).status).toBe(403); expect((await hit(ORIGIN, '{')).status).toBe(400); expect((await hit(ORIGIN)).status).toBe(200); const w = a.live('https://mau.pt'); await expect(w.open).rejects.toThrow(/401/); });
  it('denuncia sem conta: recebe o código por email, e as páginas legais abrem-se sem entrar', async () => {
    const alvo = await join2('alvo'), fora = browser(), { code: c } = await fora.auth('denounce', { link: `${ORIGIN}/perfil/alvo`, reason: 'identidade', note: 'Usa o nome e a fotografia de outra pessoa.', name: 'Eva Lopes', email: 'eva@fora.pt', good: true });
    await until(() => mails.some((m) => m.to === 'eva@fora.pt' && m.body.includes(c))); expect(await fora.auth('denounced', { code: c })).toMatchObject({ state: 'aberta' }); await expect(fora.rpc('getReports', { state: 'aberta' })).rejects.toMatchObject({ status: 401 }); await expect(alvo.rpc('getReports', { state: 'aberta' })).rejects.toMatchObject({ status: 403 });
    await expect(browser('https://mau.pt').auth('denounce', {})).rejects.toMatchObject({ status: 403 });
  });
  it('motores de busca: as páginas abertas têm endereço próprio e o que pede conta fica de fora', async () => {
    const b = browser(), get = async (path: string) => { const r = await b.send(path); return { type: r.headers.get('content-type'), robots: r.headers.get('x-robots-tag'), text: await r.text() }; };
    expect(await get('/ajuda')).toMatchObject({ type: expect.stringContaining('text/html'), robots: null, text: `<link rel="canonical" href="${ORIGIN}/ajuda">` }); expect((await get('/ajuda/')).robots).toBeNull(); expect(await get('/perfil/ana')).toMatchObject({ robots: 'noindex', text: 'moldura' }); expect((await get('/')).robots).toBeNull();
    expect(await get('/robots.txt')).toMatchObject({ type: expect.stringContaining('text/plain'), text: `Sitemap: ${ORIGIN}/sitemap.xml` }); expect(await get('/sitemap.xml')).toMatchObject({ type: expect.stringContaining('application/xml'), text: `<loc>${ORIGIN}/ajuda</loc>` });
  });
  it('a ligação web de apagamento abre sem sessão mas não autoriza mutações anónimas ou de terceiros',async()=>{
    const anonymous=browser(),page=await anonymous.send('/apagar-conta');expect(page.status).toBe(200);
    expect(await page.text()).toContain(ORIGIN+'/apagar-conta');
    const a=await join2('apagarweb'),b=await join2('outroapagarweb');
    await expect(anonymous.auth('deleteAccount',{handle:'apagarweb',proof:'segredo-forte-fiavel-apagarweb'})).rejects.toMatchObject({status:401});
    await expect(a.auth('deleteAccount',{handle:'outroapagarweb',proof:'segredo-forte-fiavel-apagarweb'})).rejects.toMatchObject({status:400});
    await expect(a.auth('deleteAccount',{handle:'apagarweb',proof:'errada'})).rejects.toMatchObject({status:403});
    expect(app.db.users.has(a.id)).toBe(true);expect(app.db.users.has(b.id)).toBe(true);
    await a.auth('deleteAccount',{handle:'apagarweb',proof:'segredo-forte-fiavel-apagarweb'});
    expect(app.db.users.has(a.id)).toBe(false);expect(app.vault.creds.has(a.id)).toBe(false);expect(app.db.users.has(b.id)).toBe(true);
  });
  it('apagar a conta exige prova e leva tudo', async () => { const a = await join2('vai'); await expect(a.auth('deleteAccount', { handle: 'vai', proof: 'x' })).rejects.toThrow(/certa/); await a.auth('deleteAccount', { handle: 'vai', proof: 'segredo-forte-fiavel-vai' }); await expect(browser().auth('login', { who: 'vai', password: 'segredo-forte-fiavel-vai' })).rejects.toThrow(); expect(app.vault.creds.get(a.id)).toBeUndefined(); });
});

describe('rede', () => {
  it('um servidor real não ativa supervisão sem validação e mantém o apoio acessível', async () => {
    const adult = await join2('adultoguard'), minor = browser();
    const birth = new Date(Date.UTC(new Date().getUTCFullYear()-15,0,1)).toISOString().slice(0,10);
    await minor.auth('register', { termsVersion:TERMS, name: 'Pessoa Menor Teste', handle: 'menorguard', birth, contact: 'menorguard@mail.pt', password: 'segredo-forte-fiavel-menorguard' });
    const me = await minor.rpc('getMe'); expect(me.minor).toBe(true);
    await minor.rpc('askGuard', { parent: 'adultoguard' });
    expect(await adult.rpc('getFamily')).toMatchObject({ verificationRequired:true, children:[{ state:'pedido', usedToday:0, week:[], friends:[], pending:[] }] });
    await minor.rpc('askGuard', { parent: 'adultoguard' });
    expect((await adult.rpc('getFamily')).children).toHaveLength(1);
    await minor.rpc('cancelGuard', { parent: adult.id });
    expect((await adult.rpc('getFamily')).children).toEqual([]);
    await expect(adult.rpc('setGuard', { child:me.id, on:true })).rejects.toThrow();
    await minor.rpc('askGuard', { parent:'adultoguard' });
    await expect(adult.rpc('setGuard', { child:me.id, on:true })).rejects.toMatchObject({ status:403 });
    await expect(minor.rpc('publish', { text:'Teste', audience:'amigos', media:[] })).rejects.toMatchObject({ status:403 });
    app.db.guards.patch(`${me.id}:${adult.id}`, { state:'ativa' });
    expect((await adult.rpc('getFamily')).children).toEqual([]);
    expect((await minor.rpc('getMe')).guard).toBe('falta');
    await expect(adult.rpc('giveTime', { child:me.id, mins:30 })).rejects.toMatchObject({ status:403 });
    await expect(adult.rpc('childFriend', { child:me.id, who:adult.id, on:true })).rejects.toMatchObject({ status:403 });
    expect(await minor.rpc('openHelpRequest',{kind:'support',category:'seguranca',title:'Pedido de apoio de teste',body:'Preciso de ajuda com este pedido sintético.'})).toHaveProperty('id');
    await adult.rpc('setGuard', { child:me.id, on:false });
    expect(app.db.guards.has(`${me.id}:${adult.id}`)).toBe(false);
  });

  it('o tempo é o da terra do perfil, e para fora só vai o nome dela', async () => {
    const a = await join2('tempo'); expect(await a.rpc('getWeather', {})).toBeNull(); expect(forecasts).toEqual([]); await a.rpc('updateProfile', { city: 'Braga' }); expect(await a.rpc('getWeather', {})).toEqual({ city: 'Braga', lost: true }); await a.rpc('getWeather', { city: 'Évora' }); expect(forecasts).toEqual(['Braga', 'Évora']);
    await expect(browser().rpc('getWeather', { city: 'Braga' })).rejects.toMatchObject({ status: 401 });
  });
  it('contas reais novas limitam a exposição e alterações parciais preservam os outros campos', async () => {
    const a=await join2('privacidadebase'), b=await join2('curiosidadebase');
    expect((await a.rpc('getMe')).settings).toMatchObject({privado:true,online:false,lidas:false,mensagens:'amigos',campos:{cidade:'ninguem',trabalho:'ninguem',pronomes:'ninguem',ligacoes:'ninguem'}});
    await a.rpc('updateProfile',{city:'Faro',work:'Local sintético'});
    expect(await b.rpc('getProfile',{who:a.id})).toMatchObject({hidden:true,canMessage:false});
    await expect(b.rpc('openChat',{who:a.id})).rejects.toMatchObject({status:403});
    await a.rpc('updateSettings',{mensagens:'todos'});
    const {id:chat}=await b.rpc('openChat',{who:a.id});
    await b.rpc('sendMessage',{chat,text:'Pedido sintético'});
    await a.rpc('updateSettings',{mensagens:'amigos'});
    await expect(b.rpc('sendMessage',{chat,text:'Nova mensagem não autorizada'})).rejects.toMatchObject({status:403});
    await a.rpc('setFriend',{who:b.id,on:true}); await b.rpc('setFriend',{who:a.id,on:true});
    await b.rpc('sendMessage',{chat,text:'Mensagem agora autorizada'});
    await a.rpc('updateSettings',{mensagens:'ninguem'});
    await expect(b.rpc('sendMessage',{chat,text:'Nem mesmo amigos'})).rejects.toMatchObject({status:403});
    await a.rpc('setFriend',{who:b.id,on:false});
    expect(await b.rpc('getProfile',{who:a.id})).not.toHaveProperty('city');
    await a.rpc('updateSettings',{campos:{cidade:'todos'}});
    expect((await a.rpc('getMe')).settings.campos).toMatchObject({cidade:'todos',trabalho:'ninguem',pronomes:'ninguem',ligacoes:'ninguem'});
    expect(await b.rpc('getProfile',{who:a.id})).toHaveProperty('city','Faro');
    expect(await b.rpc('getProfile',{who:a.id})).not.toHaveProperty('work');
    await a.rpc('publish',{text:'Publicação sintética',audience:'amigos',media:[]});
    expect((await b.rpc('getProfile',{who:a.id})).counts.posts).toBe(0);
  });
  it('duas pessoas veem-se em tempo real e nada se perde ao reiniciar', async () => {
    const a = await join2('rita'), b = await join2('joao'), wa = a.live(), wb = b.live(); await Promise.all([wa.open, wb.open]); await a.rpc('setFriend', { who: b.id, on: true }); await until(() => wb.got.some((e) => e.t === 'aviso')); await b.rpc('setFriend', { who: a.id, on: true }); await a.rpc('updateSettings',{online:true}); await b.rpc('updateSettings',{online:true}); expect((await a.rpc('getPeople'))[0].online).toBe(true); await a.rpc('publish', { text: 'Olá https://exemplo.pt', audience: 'amigos', media: [] }); await until(() => wb.got.some((e) => e.t === 'novo')); expect((await b.rpc('getFeed', { scope: 'recente' })).items[0].link.title).toBe('Como se vai chamar'); const { id } = await a.rpc('openChat', { who: b.id }); await a.rpc('sendMessage', { chat: id, text: 'então?' }); await until(() => wb.got.some((e) => e.t === 'mensagem')); await b.rpc('typing', { id }); await until(() => wa.got.some((e) => e.t === 'escreve')); wa.w.close(); wb.w.close();
    // Simula uma linha de utilizador gravada por uma versão antiga, e outra pela nova.
    const accepted=app.db.users.get(b.id)!.termsAccepted, legacy={v:'2020-01-01',at:1};
    expect(accepted?.v).toBe(TERMS);
    app.db.users.patch(a.id,{terms:legacy,termsAccepted:undefined,termsNotice:undefined});
    await a.auth('state'); expect(app.db.users.get(a.id)!.termsNotice?.v).toBe(TERMS);
    await app.stop(); app = await start(cfg, opt);
    expect(app.db.users.get(a.id)).toMatchObject({terms:legacy,termsNotice:{v:TERMS}});
    expect(app.db.users.get(a.id)!.termsAccepted).toBeUndefined();
    expect(app.db.users.get(b.id)!.termsAccepted).toEqual(accepted);
    expect((await a.rpc('getMe')).id).toBe(a.id);
    expect((await b.rpc('getMessages', { chat: id })).items.at(-1).text).toBe('então?'); expect((await b.rpc('getFeed', { scope: 'recente' })).items).toHaveLength(1);
  });
  it('uma imagem com nudez é enviada mas não chega a ser publicada, e a outra passa', async () => {
    const p = await join2('porteiro'), up = async () => (await (await p.send('/api/media?name=x.webp', { method: 'POST', body: readFileSync('src/api/fotos/gato.webp'), headers: { 'content-type': 'image/webp' } })).json()).id as string, post = (id: string) => p.rpc('publish', { text: 'Que caralho de dia', audience: 'publico', media: [{ id, kind: 'foto' }] });
    const good = await up(), made = await post(good); expect(app.db.posts.get(made.id)).toMatchObject({ text: 'Que pudim de dia' }); expect(app.db.media.get(good)!.nu).toBeLessThan(45); expect(app.db.reports.by('target', made.id)).toHaveLength(0);
    const bad = await up(); app.db.media.patch(bad, { nu: 95 }); await expect(post(bad)).rejects.toMatchObject({ status: 403, message: expect.stringMatching(/nudez/) });
  }, 30_000);
  it('ficheiros: tipo pelo conteúdo, partes, limites e dono', async () => {
    const a = await join2('foto'), up = (b: Buffer, type = 'image/png') => a.send('/api/media?name=x.png&w=10&h=10', { method: 'POST', body: new Uint8Array(b), headers: { 'content-type': type } }), png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGMQTFv1HwADzgIhJrqDlAAAAABJRU5ErkJggg==','base64'), m = await (await up(png)).json(); expect(m).toMatchObject({ kind: 'foto', mime: 'image/png', size: png.length }); const part = await a.send(`/media/${m.id}`, { headers: { range: 'bytes=1-3' } }); expect([part.status, await part.text()]).toEqual([206, 'PNG']); expect((await a.send(`/media/${m.id}`, { headers: { range: 'bytes=9999-' } })).status).toBe(416); expect((await browser().send(`/media/${m.id}`)).status).toBe(404);
    const page = await (await up(Buffer.from('<script>alert(1)</script>'), 'text/html')).json(); expect(page.kind).toBe('ficheiro'); const got = await a.send(`/media/${page.id}`); expect(got.headers.get('content-type')).toBe('application/octet-stream'); expect(got.headers.get('content-disposition')).toMatch(/^attachment/); expect((await up(Buffer.alloc(3_500_000, 1))).status).toBe(400); const payload=Buffer.from('Fonte\0digitalSourceType trainedAlgorithmicMedia'),meta=Buffer.alloc(payload.length+12);meta.writeUInt32BE(payload.length);meta.write('tEXt',4);payload.copy(meta,8);meta.writeUInt32BE(crc32(meta.subarray(4,-4)),meta.length-4);const raw=Buffer.concat([png.subarray(0,-12),meta,png.subarray(-12)]),ai = await (await up(raw)).json(); expect(ai.ai).toBe(true);expect(ai.size).toBe(png.length);expect(Buffer.from(await (await a.send('/media/'+ai.id)).arrayBuffer())).toEqual(png);expect((await up(Buffer.concat([png,Buffer.from('extra')]))).status).toBe(400);const original=await (await a.send('/api/media?name=original.png&ficheiro=1',{method:'POST',body:new Uint8Array(raw),headers:{'content-type':'image/png'}})).json();expect(original.kind).toBe('ficheiro');expect(Buffer.from(await (await a.send('/media/'+original.id)).arrayBuffer())).toEqual(raw); const b = await join2('outro'); await expect(b.rpc('publish', { text: '', audience: 'publico', media: [{ id: m.id, kind: 'foto' }] })).rejects.toThrow(/não é teu/);
    const { id } = await a.rpc('publish', { text: '', audience: 'publico', media: [{ id: m.id, kind: 'foto' }] }); await a.rpc('deletePost', { id }); await until(async () => (await a.send(`/media/${m.id}`)).status === 404);
  });
  it('painel da equipa: só para ela, termina sessões, põe os ficheiros em pausa e mede a máquina', async () => {
    const boss = browser(); const flow=await boss.auth('login', { who: 'ana', password: 'segredo-forte-fiavel-ana' }); await boss.auth('second',{flow:flow.flow,code:adminRecovery[1]}); const p = await join2('painel'); for (const op of ['getPanel', 'getSystem', 'getTeam', 'getSite']) await expect(p.rpc(op, op === 'getPanel' ? { days: 7 } : undefined)).rejects.toMatchObject({ status: 403 });
    const up = () => p.send('/api/media?name=x.txt', { method: 'POST', body: 'olá', headers: { 'content-type': 'text/plain' } }); expect((await up()).status).toBe(200); await boss.rpc('setBrake', { id: 'ficheiros', on: true, why: 'Estamos a arrumar o armazém.' }); expect((await up()).status).toBe(403); await boss.rpc('setBrake', { id: 'ficheiros', on: false, why: '' }); expect((await up()).status).toBe(200);
    const sys = await boss.rpc('getSystem'); expect(sys.machine).toMatchObject({ kind: 'servidor', store: cfg.database ? 'Postgres' : 'SQLite' }); expect(sys.machine.minutes).toHaveLength(60); expect(sys.machine.minutes.at(-1).n + sys.machine.minutes.at(-2).n).toBeGreaterThan(0); expect(JSON.stringify(sys)).not.toMatch(/segredo|mail\.pt/);
    expect((await boss.rpc('getAccount', { who: 'painel' })).access).toEqual({ sessions: 1, two: false,lastAccess:expect.any(Number) }); expect(await boss.rpc('endSessions', { who: p.id })).toEqual({ n: 1 }); await expect(p.rpc('getMe')).rejects.toMatchObject({ status: 401 });
  });
  it('mantém todas as perguntas livres e fontes da pesquisa no próprio servidor', async () => {
    const a = await join2('paga'), before=aiRequests.length;
    await a.rpc('publish', { text: 'O café da praça é bom', audience: 'publico', media: [] });
    // Uma conta real nasce privada: o autor lê o texto, mas não o transfere ao fornecedor.
    expect(await a.rpc('ask', { q: 'café bom?' })).toMatchObject({ ai: false, text: 'O café da praça é bom' });
    expect(aiRequests).toHaveLength(before);
    await a.rpc('updateSettings',{privado:false});
    expect(await a.rpc('ask', { q: 'café bom?' })).toMatchObject({ ai: false, text: 'O café da praça é bom' });
    expect(await a.rpc('ask', { q:'café bom? Pessoa Exemplo pessoa@example.invalid' })).toMatchObject({ ai:false });
    expect(aiRequests).toHaveLength(before);
    await a.rpc('publish',{text:'Café bom: relato reservado para mim',audience:'eu',media:[]});
    expect(await a.rpc('ask',{q:'café bom?'})).toMatchObject({ai:false});
    expect(await a.rpc('ask',{q:'apoio psicológico'})).toMatchObject({ai:false,sources:[]});
    expect(aiRequests).toHaveLength(before);
  });
  it('protege chats, texto avulso, publicações privadas e mensagens não entregues nas ajudas',async()=>{
    const a=await join2('ajuda1'),b=await join2('ajuda2'),before=aiRequests.length;
    await a.rpc('setFriend',{who:b.id,on:true}); await b.rpc('setFriend',{who:a.id,on:true});
    const {id:chat}=await a.rpc('openChat',{who:b.id});
    await a.rpc('sendMessage',{chat,text:'Texto recebido para resumir.'});
    await a.rpc('sendMessage',{chat,text:'MARCADOR-AGENDADO NÃO ENTREGUE.',at:Date.now()+3600000});
    const sent=await a.rpc('sendMessage',{chat,text:'MARCADOR-EXPIRADO reservado.'});
    app.db.messages.patch(sent.id,{until:Date.now()-1});
    const result=await b.rpc('assist',{do:'resumir',chat});
    expect(result.ai).toBe(false);expect(result.text).toContain('Texto recebido');expect(result.text).not.toContain('MARCADOR');
    expect(await b.rpc('assist',{do:'responder',chat})).toMatchObject({ai:false});
    expect(await a.rpc('assist',{do:'responder',text:'rascunho privado'})).toMatchObject({ai:false});
    await expect(a.rpc('assist',{do:'traduzir',text:'segredo privado',lang:'en'})).rejects.toThrow();
    let post=await a.rpc('publish',{text:'Texto a traduzir',audience:'publico',media:[]});
    await expect(a.rpc('assist',{do:'traduzir',post:post.id,lang:'en'})).rejects.toThrow();
    expect(aiRequests).toHaveLength(before);
    await a.rpc('updateSettings',{privado:false});
    await expect(a.rpc('assist',{do:'traduzir',post:post.id,lang:'en'})).rejects.toThrow();
    await expect(b.rpc('assist',{do:'traduzir',post:post.id,lang:'en'})).rejects.toThrow();
    const publicPost=await a.rpc('publish',{text:'Contacto de terceiro pessoa@example.invalid em texto público.',audience:'publico',media:[]});
    await expect(b.rpc('assist',{do:'traduzir',post:publicPost.id,lang:'en'})).rejects.toThrow();
    expect(aiRequests).toHaveLength(before);
    await expect(a.rpc('assist',{do:'traduzir',post:post.id,text:'mistura privada',lang:'en'})).rejects.toThrow();
    app.db.posts.patch(post.id,{sensitive:true});
    await expect(a.rpc('assist',{do:'traduzir',post:post.id,lang:'en'})).rejects.toThrow();
    expect(await a.rpc('ask',{q:'Texto a traduzir'})).toMatchObject({ai:false});
    expect(aiRequests).toHaveLength(before);
  });
  it('não deixa espreitar a rede interna', () => { for (const ip of ['127.0.0.1', '10.1.2.3', '169.254.169.254', '192.168.1.1', '172.20.0.1', '100.64.0.1', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '0.0.0.0']) expect([ip, internal(ip)]).toEqual([ip, true]); for (const ip of ['1.1.1.1', '2606:4700::1111']) expect(internal(ip)).toBe(false); });
});

it('contas antigas sem aceitação explícita não criam nem carregam UGC, mas mantêm leitura, segurança e direitos',async()=>{
  const a=await join2('termoslegado'),b=await join2('termosvizinho');
  await a.rpc('setFriend',{who:b.id,on:true}); await b.rpc('setFriend',{who:a.id,on:true});
  const {id:chat}=await a.rpc('openChat',{who:b.id});
  const {id:secretChat}=await a.rpc('openChat',{who:b.id,secret:true});
  const post=await a.rpc('publish',{text:'Publicação anterior sintética',audience:'amigos',media:[]});
  const msg=await a.rpc('sendMessage',{chat,text:'Mensagem agendada sintética',at:Date.now()+3600000});
  const forthcoming=await a.rpc('publish',{text:'Agendamento sintético',audience:'amigos',at:Date.now()+3600000,media:[]});
  app.db.users.patch(a.id,{termsAccepted:undefined,termsNotice:{v:TERMS,at:1},terms:{v:TERMS,at:1}});
  expect(await a.rpc('getMe')).toMatchObject({pendingTerms:TERMS});
  const noTerms={status:403};
  await expect(a.rpc('publish',{text:'Não publicar',audience:'amigos',media:[]})).rejects.toMatchObject(noTerms);
  await expect(a.rpc('comment',{post:post.id,text:'Não comentar'})).rejects.toMatchObject(noTerms);
  await expect(a.rpc('sendMessage',{chat,text:'Não enviar'})).rejects.toMatchObject(noTerms);
  await expect(a.rpc('updateProfile',{bio:'Texto não aceite'})).rejects.toMatchObject(noTerms);
  expect((await a.send('/api/media?name=terms.txt',{method:'POST',body:'synthetic-text',headers:{'content-type':'text/plain'}})).status).toBe(403);
  expect(await a.rpc('getPost',{id:post.id})).toMatchObject({text:'Publicação anterior sintética'});
  expect(await a.rpc('getMessages',{chat})).toBeDefined();
  await expect(a.rpc('putKey',{id:secretChat,key:'texto arbitrário'})).rejects.toThrow(/Chave pública inválida/);
  const {makeKeys}=await import('../core/secret');const key=(await makeKeys()).pub;
  await a.rpc('putKey',{id:secretChat,key});expect(app.db.chatMembers.get(secretChat+':'+a.id)?.keys).toBe(key);
  await a.rpc('updateSettings',{privado:true});await a.rpc('updateProfile',{bio:''});
  const other=await b.rpc('publish',{text:'Conteúdo sintético denunciado',audience:'amigos',media:[]});
  await a.rpc('report',{what:'publicacao',target:other.id,reason:'spam',note:'Teste'});
  await a.rpc('block',{who:b.id,on:true});await a.rpc('block',{who:b.id,on:false});
  expect(await a.rpc('exportData')).toBeDefined();
  await expect(a.rpc('acceptTerms',{version:TERMS,accepted:false})).rejects.toThrow();
  await expect(a.rpc('acceptTerms',{version:'versao-antiga',accepted:true})).rejects.toThrow();
  expect(app.db.users.get(a.id)?.termsAccepted).toBeUndefined();
  expect(await a.rpc('acceptTerms',{version:TERMS,accepted:true})).toMatchObject({version:TERMS});
  const record=app.db.users.get(a.id)?.termsAccepted;expect(record?.v).toBe(TERMS);expect(record?.at).toBeGreaterThan(1);
  await a.rpc('acceptTerms',{version:TERMS,accepted:true});expect(app.db.users.get(a.id)?.termsAccepted).toEqual(record);
  expect((await a.rpc('getMe')).pendingTerms).toBeUndefined();
  expect(app.db.posts.get(forthcoming.id)?.status).toBe('rascunho');expect(app.db.messages.get(msg.id)?.termsHold).toBe(true);
  await a.rpc('publish',{text:'Agora aceite',audience:'amigos',media:[]});
  expect((await a.send('/api/media?name=terms.txt',{method:'POST',body:'synthetic-text',headers:{'content-type':'text/plain'}})).status).toBe(200);
});
