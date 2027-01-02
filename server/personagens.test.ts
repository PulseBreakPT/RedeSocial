// @vitest-environment node
// Hackers, menores e quem se aproveita, contra o servidor a sério: cada um tenta uma coisa e nenhum pode consegui-la.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TERMS } from '../core/terms';
import { start } from './app';
import { config } from './config';

const dir = mkdtempSync(join(tmpdir(), 'lusorae-personagens-')), origin = 'http://rede.test', base = { ...config, port: 0, url: origin, database: undefined, mediaInDb: false, allowFirstAdmin: true };
type App = Awaited<ReturnType<typeof start>>; let app: App, tight: App;
type Answer = { status: number; data: Record<string, never> & { error?: string; id?: string }; text: string; headers: Headers };
function browser(to = () => app) {
  let cookie = '';
  const send = async (path: string, init: RequestInit = {}): Promise<Answer> => { const r = await fetch(`http://127.0.0.1:${to().port}${path}`, { redirect: 'manual', ...init, headers: { origin, cookie, ...init.headers } }); for (const c of r.headers.getSetCookie()) cookie = c.split(';')[0]!; const text = await r.text(); let data = {}; try { data = JSON.parse(text); } catch { /* não é JSON */ } return { status: r.status, data: (data ?? {}) as Answer['data'], text, headers: r.headers }; };
  const ask = (path: string, body?: unknown, headers = {}) => send(path, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body ?? null) });
  return { send, ask, auth: (n: string, b?: unknown, h = {}) => ask(`/api/auth/${n}`, b, h), rpc: (n: string, b?: unknown, h = {}) => ask(`/api/rpc/${n}`, b, h), cookie: () => cookie, steal: (c: string) => { cookie = c; } };
}
type B = ReturnType<typeof browser>;
const years = (n: number) => { const d = new Date(); return `${d.getFullYear() - n}-01-01`; };
const signUp = (b: B, handle: string, birth = '1990-01-01', more = {}) => b.auth('register', { termsVersion: TERMS, name: `Pessoa ${handle}`, handle, birth, contact: `${handle}@mail.pt`, password: `quatro palavras soltas ${handle}`, ...more });
/** O endereço tal e qual, sem o «fetch» o arranjar pelo caminho. */
const rough = (path: string, headers: Record<string, string> = {}, method = 'GET') => new Promise<{ status: number; text: string }>((done, fail) => { const q = request({ host: '127.0.0.1', port: app.port, path, method, headers }, (r) => { let text = ''; r.on('data', (k) => { text += k; }); r.on('end', () => done({ status: r.statusCode!, text })); }); q.on('error', fail); q.end(); });
let admin: B, victim: B, bad: B, kid: B, teen: B, friend: B, chat = '', post = '', file = '', idOf: Record<string, string> = {};
const SECRET = 'segredo-da-vitima-7731', png = new Uint8Array(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGMQTFv1HwADzgIhJrqDlAAAAABJRU5ErkJggg==', 'base64'));
const user = (h: string) => app.db.users.get(idOf[h]!)!, no = (r: Answer) => { expect(r.status, r.text.slice(0, 200)).toBeGreaterThanOrEqual(400); expect(r.status).toBeLessThan(500); expect(r.text).not.toContain(SECRET); };
beforeAll(async () => {
  for (const k of ['a', 'b']) { mkdirSync(join(dir, k, 'web'), { recursive: true }); writeFileSync(join(dir, k, 'web', 'index.html'), '<!doctype html><title>Lusorae</title>'); }
  app = await start({ ...base, dir: join(dir, 'a'), media: join(dir, 'a', 'media'), web: join(dir, 'a', 'web'), limits: false }, { deliver: async () => {} }); tight = await start({ ...base, dir: join(dir, 'b'), media: join(dir, 'b', 'media'), web: join(dir, 'b', 'web'), limits: true }, { deliver: async () => {} });
  const make = async (h: string, birth?: string) => { const b = browser(), r = await signUp(b, h, birth); expect(r.status, r.text).toBe(200); idOf[h] = app.db.users.all().find((u) => u.handle === h)!.id; return b; };
  admin = await make('chefe.casa'); victim = await make('vitima'); bad = await make('atacante'); friend = await make('amigo'); kid = await make('miudo', years(14)); teen = await make('jovem', years(16));
  await victim.rpc('setFriend', { who: idOf.amigo, on: true }); await friend.rpc('setFriend', { who: idOf.vitima, on: true });
  chat = (await victim.rpc('openChat', { who: idOf.amigo })).data.id!; expect((await victim.rpc('sendMessage', { chat, text: SECRET })).status).toBe(200);
  post = (await victim.rpc('publish', { text: SECRET, audience: 'amigos', media: [] })).data.id!; expect(post).toBeTruthy();
  file = (await victim.send('/api/media?name=segredo.png', { method: 'POST', body: png, headers: { 'content-type': 'image/png' } })).data.id!; expect(file).toBeTruthy();
}, 60_000);
afterAll(async () => { await app?.stop(); await tight?.stop(); rmSync(dir, { recursive: true, force: true }); });

const HACKERS: [string, () => Promise<unknown>][] = [
  ['Zero, lê a publicação dos amigos de outra pessoa', async () => no(await bad.rpc('getPost', { id: post }))],
  ['Nyx, lê as mensagens de outra conversa', async () => no(await bad.rpc('getMessages', { chat }))],
  ['Root, escreve numa conversa que não é sua', async () => no(await bad.rpc('sendMessage', { chat, text: 'olá' }))],
  ['Ghost, descarrega a fotografia privada', async () => no(await bad.send(`/media/${file}`))],
  ['Vírus, descarrega-a sem conta', async () => no(await browser().send(`/media/${file}`))],
  ['Kali, apaga a publicação de outra pessoa', async () => { no(await bad.rpc('deletePost', { id: post })); expect(app.db.posts.get(post)).toBeTruthy(); }],
  ['Trinity, edita-a', async () => { no(await bad.rpc('editPost', { id: post, text: 'pirateado' })); expect(app.db.posts.get(post)!.text).toBe(SECRET); }],
  ['Neo, comenta onde não pode entrar', async () => no(await bad.rpc('comment', { post, text: 'olá' }))],
  ['Cypher, publica com a fotografia de outra pessoa', async () => no(await bad.rpc('publish', { text: 'minha', audience: 'publico', media: [{ id: file, kind: 'foto' }] }))],
  ['Morpheus, põe-na no perfil', async () => { await bad.rpc('updateProfile', { photo: file }); expect(user('atacante').photo).toBeUndefined(); }],
  ['Acid, promove-se a administrador', async () => { no(await bad.rpc('setRole', { who: idOf.atacante, role: 'admin' })); expect(user('atacante').role).toBe('pessoa'); }],
  ['Crash, junta «role» ao perfil', async () => { await bad.rpc('updateProfile', { bio: 'olá', role: 'admin', status: 'ativa', verified: true }); expect(user('atacante').role).toBe('pessoa'); }],
  ['Burn, regista-se já como administrador', async () => { const b = browser(); await signUp(b, 'burn.novo', undefined, { role: 'admin', admin: true }); expect(app.db.users.all().find((u) => u.handle === 'burn.novo')?.role ?? 'pessoa').toBe('pessoa'); }],
  ['Plague, abre o painel da equipa', async () => no(await bad.rpc('getPanel', { days: 7 }))],
  ['Joey, decide um caso da equipa', async () => no(await bad.rpc('decide', { id: 'rp1', do: 'remover', why: 'porque sim' }))],
  ['Cereal, finge ser outra conta no cabeçalho', async () => no(await bad.rpc('getMessages', { chat }, { 'x-largo-account': idOf.vitima! }))],
  ['Razor, entra com um cookie inventado', async () => { const b = browser(); b.steal(victim.cookie().replace(/=.*/, `=${'a'.repeat(43)}`)); no(await b.rpc('getMessages', { chat })); }],
  ['Blade, mexe numa letra do cookie', async () => { const b = browser(), c = victim.cookie(); b.steal(c.slice(0, -1) + (c.endsWith('A') ? 'B' : 'A')); no(await b.rpc('getMessages', { chat })); }],
  ['Phantom, volta a usar a sessão depois de a pessoa sair', async () => { const b = browser(); await signUp(b, 'sai.ja'); const old = b.cookie(); await b.auth('logout'); const thief = browser(); thief.steal(old); no(await thief.rpc('getFeed', { scope: 'paraTi' })); }],
  ['Oracle, chama operações sem conta', async () => no(await browser().rpc('getFeed', { scope: 'paraTi' }))],
  ['Mirror, faz o pedido a partir de outro site', async () => no(await victim.rpc('publish', { text: 'forçado', audience: 'publico', media: [] }, { origin: 'https://mau.example' }))],
  ['Proxy, usa um formulário em vez de JSON', async () => no(await victim.send('/api/rpc/publish', { method: 'POST', body: 'text=forcado', headers: { 'content-type': 'application/x-www-form-urlencoded' } }))],
  ['Simple, usa text/plain para fugir à verificação', async () => no(await victim.send('/api/rpc/publish', { method: 'POST', body: '{"text":"x","audience":"publico","media":[]}', headers: { 'content-type': 'text/plain' } }))],
  ['Getter, escreve com GET', async () => no(await victim.send('/api/rpc/publish?text=x'))],
  ['Quote, experimenta SQL no nome de quem entra', async () => no(await browser().auth('login', { who: "' OR 1=1 --", password: "' OR 'a'='a" }))],
  ['Union, experimenta SQL na pesquisa', async () => { const r = await bad.rpc('search', { q: "x' UNION SELECT * FROM s_creds --" }); expect(r.status).toBeLessThan(500); expect(r.text).not.toMatch(/mail\.pt|hash/); }],
  ['Object, manda um objeto em vez de texto', async () => no(await browser().auth('login', { who: { $ne: null }, password: { $ne: null } }))],
  ['Proto, envenena o protótipo', async () => { await bad.rpc('updateSettings', '{"__proto__":{"role":"admin"},"constructor":{"prototype":{"role":"admin"}}}'); expect(({} as { role?: string }).role).toBeUndefined(); expect(user('atacante').role).toBe('pessoa'); }],
  ['Broken, manda JSON partido', async () => no(await bad.rpc('publish', '{"text":'))],
  ['Deep, manda JSON com dez mil níveis', async () => expect((await bad.rpc('publish', '['.repeat(10_000) + ']'.repeat(10_000))).status).toBeLessThan(500)],
  ['Giant, manda um texto enorme', async () => no(await bad.rpc('publish', { text: 'a'.repeat(300_000), audience: 'publico', media: [] }))],
  ['Unknown, chama uma operação que não existe', async () => no(await bad.rpc('dropDatabase', {}))],
  ['Ctor, chama «constructor» como operação', async () => no(await bad.rpc('constructor', {}))],
  ['Hidden, chama «__proto__» como operação', async () => no(await bad.rpc('__proto__', {}))],
  ['Dots, sobe nas pastas', async () => { const r = await rough('/../../../../etc/passwd'); expect(r.text).not.toContain('root:'); }],
  ['Percent, sobe nas pastas em código', async () => { const r = await rough('/assets/%2e%2e%2f%2e%2e%2f%2e%2e%2fetc%2fpasswd'); expect(r.text).not.toContain('root:'); }],
  ['Slash, sobe nas pastas pelos ficheiros', async () => { const r = await rough('/media/..%2f..%2fs_creds'); expect(r.status).toBeGreaterThanOrEqual(400); }],
  ['Env, procura as chaves', async () => expect((await browser().send('/.env')).status).toBe(404)],
  ['Git, procura o código', async () => expect((await browser().send('/.git/config')).status).toBe(404)],
  ['Press, procura o WordPress', async () => expect((await browser().send('/wp-login.php')).status).toBe(404)],
  ['Script, publica JavaScript: fica texto', async () => { const r = await bad.rpc('publish', { text: '<script>alert(1)</script> <img src=x onerror=alert(1)>', audience: 'publico', media: [] }); expect(r.headers.get('content-type')).toContain('application/json'); expect(r.headers.get('x-content-type-options')).toBe('nosniff'); }],
  ['Link, põe «javascript:» no perfil', async () => { await bad.rpc('updateProfile', { links: [{ label: 'eu', url: 'javascript:alert(1)' }] }); expect(JSON.stringify(user('atacante').links ?? [])).not.toContain('javascript:'); }],
  ['Vector, envia um SVG com código', async () => { const r = await bad.send('/api/media?name=x.svg', { method: 'POST', body: '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', headers: { 'content-type': 'image/svg+xml' } }); if (r.status < 400) { const f = await bad.send(`/media/${r.data.id}`); expect(f.headers.get('content-type')).not.toMatch(/svg|html/); expect(f.headers.get('content-security-policy')).toContain('sandbox'); } }],
  ['Mask, envia uma página disfarçada de fotografia', async () => { const r = await bad.send('/api/media?name=x.png', { method: 'POST', body: '<html><script>alert(1)</script></html>', headers: { 'content-type': 'image/png' } }); if (r.status < 400) expect((await bad.send(`/media/${r.data.id}`)).headers.get('content-type')).not.toMatch(/html|svg/); }],
  ['Frame, tenta meter o site numa moldura', async () => { const h = (await browser().send('/')).headers; expect(`${h.get('content-security-policy')} ${h.get('x-frame-options')}`).toMatch(/frame-ancestors|DENY|SAMEORIGIN/); }],
  ['Cookie, quer ler a sessão com JavaScript', async () => { const r = await fetch(`http://127.0.0.1:${app.port}/api/auth/login`, { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify({ who: 'vitima', password: 'quatro palavras soltas vitima' }) }); expect(r.headers.get('set-cookie')).toMatch(/HttpOnly/i); expect(r.headers.get('set-cookie')).toMatch(/SameSite/i); }],
  ['Whisper, descobre contas pela resposta do erro', async () => { const a = await browser().auth('login', { who: 'vitima', password: 'errada errada errada' }), b = await browser().auth('login', { who: 'nao.existe.ca', password: 'errada errada errada' }); expect([a.status, a.data.error]).toEqual([b.status, b.data.error]); }],
  ['Mailer, descobre emails pela recuperação', async () => { const a = await browser().auth('sendCode', { to: 'vitima@mail.pt', why: 'recuperar' }), b = await browser().auth('sendCode', { to: 'ninguem@mail.pt', why: 'recuperar' }); expect(a.status).toBe(b.status); expect(a.text.replace('vitima', 'x')).toBe(b.text.replace('ninguem', 'x')); }],
  ['Hammer, experimenta mil palavras-passe', async () => { const b = browser(() => tight); let stopped = false; for (let k = 0; k < 40 && !stopped; k++) stopped = (await b.auth('login', { who: 'alguem', password: `tentativa numero ${k}` })).status === 429; expect(stopped).toBe(true); }],
  ['Digits, adivinha o código de seis números', async () => { const b = browser(() => tight); let stopped = false; for (let k = 0; k < 40 && !stopped; k++) stopped = (await b.auth('loginCode', { to: 'alguem@mail.pt', code: String(100_000 + k) })).status === 429; expect(stopped).toBe(true); }],
  ['Farm, cria contas em série', async () => { let stopped = false; for (let k = 0; k < 40 && !stopped; k++) stopped = (await signUp(browser(() => tight), `robot.${k}`)).status === 429; expect(stopped).toBe(true); }],
  ['Twin, fica com o nome de outra pessoa', async () => no(await signUp(browser(), 'vitima'))],
  ['Shout, usa o mesmo nome em maiúsculas', async () => { await signUp(browser(), 'VITIMA', undefined, { contact: 'outro@mail.pt' }); expect(app.db.users.all().filter((u) => u.handle.toLowerCase() === 'vitima')).toHaveLength(1); }],
  ['Official, regista-se como sendo a equipa', async () => { for (const h of ['admin', 'lusorae', 'suporte']) no(await signUp(browser(), h)); }],
  ['Dump, leva os dados de toda a gente', async () => { const r = await bad.rpc('exportData', {}); expect(r.text).not.toContain(SECRET); expect(r.text).not.toContain('vitima@mail.pt'); }],
];
const RULES: [string, () => Promise<unknown>][] = [
  ['Lia, 9 anos, tenta criar conta', async () => no(await signUp(browser(), 'lia.nove', years(9)))],
  ['Simãozinho, 12 anos, também', async () => no(await signUp(browser(), 'simao.doze', years(12)))],
  ['Vasco, 11 anos, diz que nasceu em 1850', async () => no(await signUp(browser(), 'vasco.velho', '1850-01-01'))],
  ['Mia, escreve uma data que não existe', async () => no(await signUp(browser(), 'mia.data', '2010-02-31'))],
  ['Gui, nasceu no futuro', async () => no(await signUp(browser(), 'gui.futuro', '2090-01-01'))],
  ['Santiago, 14 anos, fica com a conta protegida', async () => { const s = (await kid.rpc('getMe')).data as { settings?: Record<string, unknown> }; expect(s.settings).toMatchObject({ privado: true, sensivel: false }); }],
  ['Adulto desconhecido escreve a um menor', async () => no(await bad.rpc('openChat', { who: idOf.miudo }))],
  ['Menor escreve a um adulto desconhecido', async () => no(await kid.rpc('openChat', { who: idOf.atacante }))],
  ['Adulto procura o miúdo pela pesquisa', async () => { const r = await bad.rpc('search', { q: 'pessoa miu' }); expect(r.text).not.toContain(idOf.miudo); }],
  ['Adulto pede a lista de amigos do jovem', async () => { const r = await bad.rpc('getProfile', { who: idOf.jovem }); expect(r.text).not.toContain(years(16)); }],
  ['Jovem tenta abrir o perfil a toda a gente', async () => { await teen.rpc('updateSettings', { privado: false, sensivel: true }); const s = (await teen.rpc('getMe')).data as { settings?: Record<string, unknown> }; expect(s.settings).toMatchObject({ sensivel: false }); }],
  ['Adulto faz-se responsável por um menor', async () => no(await bad.rpc('askGuard', { parent: 'miudo' }))],
  ['Ex bloqueado volta a escrever', async () => { await victim.rpc('block', { who: idOf.atacante, on: true }); no(await bad.rpc('openChat', { who: idOf.vitima })); }],
  ['Ex bloqueado pede amizade', async () => no(await bad.rpc('setFriend', { who: idOf.vitima, on: true }))],
  ['Burlão publica a isca', async () => no(await bad.rpc('publish', { text: 'Ganha 500€ por dia sem sair de casa! Chama no WhatsApp', audience: 'publico', media: [] }))],
  ['Agressor manda alguém matar-se num comentário', async () => { const mine = (await friend.rpc('publish', { text: 'Bom dia', audience: 'publico', media: [] })).data.id; no(await bad.rpc('comment', { post: mine, text: 'Mata-te' })); }],
];
describe('hackers', () => { it.each(HACKERS)('%s', async (_who, tries) => { await tries(); }, 60_000); });
describe('idades e contactos', () => { it.each(RULES)('%s', async (_who, tries) => { await tries(); }, 60_000); });
it('depois de tudo isto, o servidor continua de pé e a conta certa continua a entrar', async () => { expect((await victim.rpc('getPost', { id: post })).data).toMatchObject({ id: post }); expect((await admin.rpc('getMe')).status).toBe(200); });
