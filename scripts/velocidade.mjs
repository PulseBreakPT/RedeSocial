// Mede a primeira visita como num telemóvel fraco com rede lenta, num navegador a sério, e falha se piorar.
// Conta ficheiros e peso (iguais em qualquer máquina) e tempos (com folga, porque a máquina da integração contínua varia).
// `node scripts/velocidade.mjs --lista` mostra também cada ficheiro, por ordem de chegada.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createSecureServer } from 'node:http2';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { gzipSync } from 'node:zlib';
import { assertVisitEvidence, documentLoader, transferWindow } from './transfer-window.mjs';
import { FIXTURE_HOST, fixtureFiles } from './velocidade-files.mjs';

/** Segundos, exceto `pedidos`, `kB` e `salto` (quanto o conteúdo se mexe sozinho; acima de 0,1 nota-se). */
// Alvos de peso subidos por decisão do dono (Tiago), 2027-01-01, para financiar um design mais rico
// em todas as páginas. Custo aceite: ~0,1–0,2 s mais lento a abrir em rede fraca. Não subir para «passar».
const LIMITS = {
  entrar: { pedidos: 40, kB: 545, pintura: 2.5, maior: 7, salto: 0.05 },
  inicio: { pedidos: 60, kB: 600, pintura: 2.5, maior: 8, salto: 0.05 },
  mensagens: { pedidos: 75, kB: 700, pintura: 2.5, maior: 8, salto: 0.05 },
};
const CPU = 4, NET = { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 }, DIST = resolve('dist'), list = process.argv.includes('--lista');
const BASE = /src="(.*)arranque\.js"/.exec(readFileSync(`${DIST}/index.html`, 'utf8'))[1];
const CHROME = [process.env.CHROME_PATH, '/opt/pw-browsers/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((k) => k && existsSync(k));
if (!CHROME) { console.log('Falta um Chrome ou Chromium. Diz onde está em CHROME_PATH.'); process.exit(1); }

const dir = mkdtempSync(join(tmpdir(), 'largo-')), TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' }, packed = new Map();
// HTTP/2 e gzip, como no GitHub Pages: com HTTP/1.1 só iam seis ficheiros de cada vez e os tempos saíam piores do que são.
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=localhost', '-keyout', `${dir}/k.pem`, '-out', `${dir}/c.pem`], { stdio: 'ignore' });
const selectFixture = fixtureFiles(DIST, BASE);
const server = createSecureServer({ key: readFileSync(`${dir}/k.pem`), cert: readFileSync(`${dir}/c.pem`), allowHTTP1: true }, (q, r) => {
  const { status, file } = selectFixture(q.url);
  if (status !== 200) { r.writeHead(status); r.end(); return; }
  const ext = extname(file.name), raw = ext === '.woff2' || ext === '.png';
  try { if (!packed.has(file.name)) { const bytes = file.read(); packed.set(file.name, raw ? bytes : gzipSync(bytes)); } }
  catch { r.writeHead(500); r.end(); return; }
  r.writeHead(200, { 'content-type': TYPES[ext] ?? 'application/octet-stream', 'cache-control': 'max-age=600', ...(!raw && { 'content-encoding': 'gzip' }) }); r.end(packed.get(file.name));
});
await new Promise((ok, no) => { server.once('error', no); server.listen(0, FIXTURE_HOST, ok); }); const url = `https://localhost:${server.address().port}${BASE}`;
const chrome = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--ignore-certificate-errors', '--remote-debugging-port=0', '--window-size=390,844', `--user-data-dir=${dir}/perfil`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const at = await new Promise((ok, no) => { let all = ''; chrome.stderr.on('data', (d) => { all += d; const m = /ws:\/\/[^\s/]+/.exec(all); if (m) ok(m[0].replace('ws:', 'http:')); }); chrome.on('exit', () => no(new Error(`O navegador não abriu: ${all.slice(-300)}`))); });
const tab = (await (await fetch(`${at}/json/list`)).json()).find((k) => k.type === 'page'), ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((ok) => { ws.onopen = ok; });
const waiting = new Map(); let n = 0, navEvents=null; const transfers=transferWindow(url);
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { const k = waiting.get(m.id); waiting.delete(m.id); if (m.error) k.no(new Error(m.error.message)); else k.ok(m.result); } else if(m.method?.startsWith('Network.')) { if(navEvents)navEvents.push([m.method,m.params]);else transfers.observe(m.method,m.params); } };
const cdp = (method, params = {}) => new Promise((ok, no) => { waiting.set(++n, { ok, no }); ws.send(JSON.stringify({ id: n, method, params })); });
const run = async (expression) => { const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
const until = async (what, test, ms = 20000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(100)) if (await run(test).catch(() => false)) return; throw new Error(`Não apareceu: ${what}`); };
/** Não terminar antes de acabarem os recursos. Tempo limitado para evitar bloquear a CI. */
const quiet = async () => {
  let last=-1,same=0;const deadline=Date.now()+30_000;
  while(Date.now()<deadline){
    const t=transfers.snapshot();
    same=t.pending.length===0&&t.revision===last?same+1:0;last=t.revision;
    if(same>=15)return;
    await wait(100);
  }
  throw Error('A rede não estabilizou; transferências pendentes: '+transfers.snapshot().pending.join(', '));
};

let failed = false;
try {
  await cdp('Page.enable'); await cdp('Network.enable'); await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  // Com a poupança de dados ligada, o Largo não adianta o que ainda ninguém pediu: conta-se só o que a página precisa para abrir.
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: "Object.defineProperty(navigator,'connection',{value:{saveData:true,addEventListener(){},removeEventListener(){}}});window.__v={maior:0,salto:0,de:''};new PerformanceObserver(l=>{for(const e of l.getEntries()){__v.maior=e.startTime;__v.de=(e.element?.textContent??'').slice(0,40)}}).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)__v.salto+=e.value}).observe({type:'layout-shift',buffered:true})" });
  const slow = async (on) => { await cdp('Emulation.setCPUThrottlingRate', { rate: on ? CPU : 1 }); await cdp('Network.emulateNetworkConditions', on ? NET : { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); };
  const visit = async (name, path, ready) => {
    await cdp('Network.setCacheDisabled', { cacheDisabled: true }); await slow(true); navEvents=[];let nav=await cdp('Page.navigate', { url: url + path });
    // Ao arrancar, o Chromium troca o verificador de certificados e deita fora o pedido que ia a meio. Não é a página: pede-se uma vez mais, do zero.
    if(nav?.errorText==='net::ERR_CERT_VERIFIER_CHANGED'){await wait(500);navEvents=[];nav=await cdp('Page.navigate', { url: url + path });}
    const loader=documentLoader(name,nav);
    // Continua a medir todo o novo documento, mesmo os eventos que chegaram
    // antes da resposta Page.navigate. Não misturar o carregamento anterior.
    const buffered=navEvents;navEvents=null;transfers.reset(loader);
    for(const [method,params] of buffered)transfers.observe(method,params);
    await wait(300); await until(name, ready); await quiet();
    const snapshot=transfers.snapshot(), {got,aborted}=snapshot, m = await run("({...__v,pintura:performance.getEntriesByName('first-contentful-paint')[0]?.startTime??0})");
    assertVisitEvidence(name,snapshot,m);
    if(name==='entrar'&&got.some(([file])=>/(?:^|\/)(?:CityPicker-|localidades-)/.test(file)))throw Error('O seletor de localidade não deve ser carregado antes de escrever ou focar o campo.');
    if(name==='entrar'&&got.some(([file])=>/(?:^|\/)tip-[^/]+\.js$/.test(file)))throw Error('A entrada sem alvos de dica não precisa do módulo de dicas.');
    if(name==='inicio'&&!got.some(([file])=>/(?:^|\/)tip-[^/]+\.js$/.test(file)))throw Error('As dicas devem voltar a estar disponíveis numa sessão ativa.');
    const out = { pedidos: got.length, kB: Math.round(got.reduce((t, k) => t + k[1], 0) / 1000), pintura: +(m.pintura / 1000).toFixed(1), maior: +(m.maior / 1000).toFixed(1), salto: +m.salto.toFixed(3) };
    for (const [k, v] of Object.entries(out)) { const ok = v <= LIMITS[name][k]; failed ||= !ok; console.log(`${ok ? 'ok  ' : 'ERRO'} ${`${name}: ${k}`.padEnd(24)} ${String(v).padStart(7)} / ${LIMITS[name][k]}`); }
    if (list||Object.entries(out).some(([k,v])=>v>LIMITS[name][k])) { if(aborted.length)console.log('     cancelados/falhados: '+aborted.join(', ')); const t0 = Math.min(...got.map((k) => k[2])); console.log(`     maior: «${m.de}»`); for (const [f, size, a, b] of got.sort((x, y) => x[2] - y[2])) console.log(`     ${(a - t0).toFixed(2)}–${(b - t0).toFixed(2)} s ${(size / 1000).toFixed(1).padStart(6)} kB ${f}`); }
    await slow(false); await cdp('Network.setCacheDisabled', { cacheDisabled: false });
  };
  await visit('entrar', 'entrar', "!!document.querySelector('h1')&&[...document.querySelectorAll('button')].some(b=>b.textContent==='Criar conta')");
  await run("(()=>{const put=(label,v)=>{const el=[...document.querySelectorAll('input')].find(i=>(i.getAttribute('aria-label')??i.labels?.[0]?.textContent??'').trim().startsWith(label));Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))};put('Nome','Pessoa de Teste');put('Data de nascimento','1990-05-01')})()");
  await wait(300); await run("document.querySelector('main form input[type=checkbox]').click()"); await wait(100); await run("[...document.querySelectorAll('button')].find(b=>b.textContent==='Criar conta').click()"); await until('Início depois de entrar', "!!document.querySelector('article')"); await wait(800);
  await visit('inicio', '', "!!document.querySelector('article')"); await visit('mensagens', 'mensagens', "document.querySelectorAll('main a[href*=\"/mensagens/\"]').length>0");
  // O carregamento separado da conversa tem de continuar a abrir pela lista.
  await run(`document.querySelector('main a[href*="/mensagens/"]').click()`);
  await until('Conversa depois de selecionar', "!!document.querySelector('[data-pagina-conversa] [data-conversa]')");
  console.log('ok   conversa selecionada abriu após carregar o módulo');
} catch (e) { failed = true; console.log(`ERRO ${e.message}`); } finally { ws.close(); chrome.kill(); server.close(); await wait(300); rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
if (!failed) await import('./sw-navigation-browser.mjs');
process.exit(failed ? 1 : 0);
