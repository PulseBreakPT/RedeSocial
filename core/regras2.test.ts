import { describe, expect, it } from 'vitest';
import { call, type In, type OpName, type Out } from './index';
import { notify, type Ctx, type Env } from './ctx';
import { createUser } from './people';
import { distress, seeksHelp } from './palavras';
import { seek, sore } from './sinais';
import { createDb } from './store';
import { tick } from './tick';
import type { Settings } from './types';

// Terça-feira, ao meio-dia.
const T0 = new Date(2026, 11, 1, 12).getTime(), H = 36e5, D = 24 * H;
function world(people = ['ana', 'rui', 'eva', 'gil']) {
  const db = createDb(); let now = T0;
  const env: Env = { online: () => true, emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: () => {} };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => { now += 1000; return call(ctx(me), name, input) as Promise<Out<K>>; };
  const add = (h: string, birth = '1990-05-05') => createUser(ctx(''), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth, id: h }); people.forEach((h) => add(h));
  const befriend = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  const post = async (who: string, text: string, more: Partial<In<'publish'>> = {}) => (await as(who, 'publish', { text, audience: 'publico', media: [], ...more })).id;
  const reel = (who: string, text: string, music: string) => post(who, text, { short: true, words: { lines: [text], tone: 0, style: 'palavra' }, music });
  const story = async (who: string, stickers: In<'addStory'>['stickers'] = []) => (await as(who, 'addStory', { text: 'Olá', tone: 0, audience: 'amigos', stickers })).id;
  const set = (u: string, s: Partial<Settings>) => db.users.patch(u, { settings: { ...db.users.get(u)!.settings, ...s } });
  const got = (u: string, kind: string) => db.notices.by('user', u).filter((n) => n.kind === kind);
  const reels = async (u: string) => (await as(u, 'getReels', {})).map((r) => r.author.id);
  return { db, as, ctx, add, befriend, post, reel, story, set, got, reels, now: () => now, pass: (ms: number) => { now += ms; }, tick: () => tick(ctx('')) };
}
const poll = (options: string[], right?: number) => ({ kind: (right === undefined ? 'sondagem' : 'quiz') as 'sondagem' | 'quiz', text: 'Praia ou serra?', x: 0.5, y: 0.5, options, ...(right !== undefined && { right }) });
const event = { name: 'Jantar', about: '', at: T0 + 2 * D, place: 'Braga', audience: 'publico' as const, tone: 1 };
const group = { name: 'Vizinhos', about: '', rules: [], topic: 'bairro', privacy: 'publico' as const, askJoin: false, askPost: false, tone: 1 };

describe('privacidade do mapa',()=>{
  it('limita o mapa a adultos, aplica bloqueios e expira também os dados persistidos',async()=>{
    const w=world();w.add('lia','1990-01-01');await w.befriend('ana','rui');await w.befriend('ana','lia');w.db.users.patch('lia',{birth:'2012-01-01'});
    w.set('ana',{mapa:'amigos'});const place={lat:37.012345,lng:-7.987654,at:w.now()};w.db.users.patch('ana',{place});
    expect(await w.as('lia','getMap',undefined as never)).toEqual([]);expect((await w.as('rui','getMap',undefined as never))[0]).toMatchObject({lat:37.01,lng:-7.99});
    w.db.users.patch('ana',{birth:'2012-01-01'});expect(await w.as('rui','getMap',undefined as never)).toEqual([]);expect((await w.as('ana','getMe',undefined as never)).place).toBeUndefined();w.tick();expect(w.db.users.get('ana')?.place).toBeUndefined();
    w.db.users.patch('ana',{birth:'1990-01-01',place:{...place,at:w.now()}});await w.as('rui','block',{who:'ana',on:true});expect(await w.as('rui','getMap',undefined as never)).toEqual([]);
    w.pass(D);expect((await w.as('ana','getMe',undefined as never)).place).toBeUndefined();w.tick();expect(w.db.users.get('ana')?.place).toBeUndefined();
    w.set('ana',{mapa:'proximos'});w.db.users.patch('ana',{place:{...place,at:w.now()}});await w.as('ana','updateSettings',{mapa:'amigos'});expect(w.db.users.get('ana')?.place).toBeUndefined();
    w.db.users.patch('ana',{birth:'invalid',place:{...place,at:w.now()}});expect((await w.as('ana','getMe',undefined as never)).place).toBeUndefined();w.tick();expect(w.db.users.get('ana')?.place).toBeUndefined();
  });
});
describe('histórias', () => {
  it('quem faz anos vem à frente, se deixar que se saiba', async () => {
    const w = world(); w.add('ivo', '1988-12-01'); for (const u of ['ivo', 'eva']) await w.befriend('ana', u); await w.story('ivo'); await w.story('eva');
    w.set('ivo', { aniversario: 'ninguem' }); expect(await w.reels('ana')).toEqual(['eva', 'ivo']); w.set('ivo', { aniversario: 'amigos' }); expect(await w.reels('ana')).toEqual(['ivo', 'eva']);
    await w.story('ana'); expect((await w.reels('ana'))[0]).toBe('ana');
  });
  it('as dos favoritos que estão quase a acabar passam à frente, as de quem nunca se abre ficam para trás', async () => {
    const w = world(); for (const u of ['rui', 'eva', 'gil']) await w.befriend('ana', u); await w.as('ana', 'setLink', { who: 'rui', kind: 'favorito', on: true }); await w.as('ana', 'setLink', { who: 'eva', kind: 'favorito', on: true });
    await w.story('rui'); w.pass(10 * H); await w.story('eva'); expect(await w.reels('ana')).toEqual(['eva', 'rui']); w.pass(12.5 * H); expect(await w.reels('ana')).toEqual(['rui', 'eva']); w.pass(2 * D);
    for (let k = 0; k < 5; k++) { await w.story('gil'); w.pass(25 * H); } await w.story('eva'); await w.as('ana', 'setLink', { who: 'eva', kind: 'favorito', on: false }); await w.story('gil'); expect(await w.reels('ana')).toEqual(['eva', 'gil']);
    const id = (await w.as('ana', 'getReels', { who: 'gil' }))[0]!.stories[0]!.id; await w.as('ana', 'viewStory', { id }); w.pass(25 * H); await w.story('eva'); await w.story('gil'); expect(await w.reels('ana')).toEqual(['gil', 'eva']);
  });
  it('quando a história acaba, quem perguntou fica a saber o resultado, uma vez', async () => {
    const w = world(); for (const u of ['rui', 'eva', 'gil']) await w.befriend('ana', u); const id = await w.story('ana', [poll(['Praia', 'Serra']), { ...poll(['1143', '1640'], 0), text: 'Em que ano?' }]), [a, b] = w.db.stories.get(id)!.stickers;
    for (const [u, v, q] of [['rui', 'Praia', '1143'], ['eva', 'Praia', '1640'], ['gil', 'Serra', '1143']] as const) { await w.as(u, 'answerSticker', { id, sticker: a!.id, answer: v }); await w.as(u, 'answerSticker', { id, sticker: b!.id, answer: q }); }
    w.tick(); expect(w.got('ana', 'sondagem')).toHaveLength(0); w.pass(25 * H); w.tick(); w.pass(6e4); w.tick(); expect(w.got('ana', 'sondagem').map((n) => [n.name, n.text])).toEqual([['Praia ou serra?', 'Praia (67%)'], ['Em que ano?', 'Acertaram 2 de 3 pessoas.']]);
  });
  it('uma contagem é sempre para um dia que ainda vem', async () => {
    const w = world(), count = (at: number) => w.story('ana', [{ kind: 'contagem', text: 'Festa', x: 0.5, y: 0.5, at }]); await expect(count(T0 - D)).rejects.toThrow(/já lá vai/); await expect(count(T0 + D)).resolves.toBeTruthy();
  });
});

describe('vídeos', () => {
  const order = async (w: ReturnType<typeof world>, u: string) => (await w.as(u, 'getShorts', {})).items.map((p) => p.id);
  it('o mesmo som não vem a seguir, e os meus ficam para o fim', async () => {
    const w = world(), c = await w.reel('eva', 'três', 'chuva'), mine = await w.reel('gil', 'meu', 'noite'), a = await w.reel('ana', 'um', 'pulso'), b = await w.reel('rui', 'dois', 'pulso'), l = await order(w, 'gil');
    expect(l.at(-1)).toBe(mine); expect(l.indexOf(c)).toBe(1); expect([l[0], l[2]].sort()).toEqual([a, b].sort());
    expect((await w.as('gil', 'getShorts', { first: mine })).items[0]!.id).toBe(mine);
  });
  it('um som que já cansa vai para o fim, até se ver um até ao fim', async () => {
    const w = world(), old = [await w.reel('ana', 'a', 'pulso'), await w.reel('rui', 'b', 'pulso'), await w.reel('eva', 'c', 'pulso')]; await w.as('gil', 'seen', { list: old.map((id) => ({ id, ms: 700 })) }); w.pass(H);
    const quiet = await w.reel('ana', 'd', 'chuva'), again = await w.reel('eva', 'e', 'pulso'); let l = await order(w, 'gil'); expect(l.indexOf(quiet)).toBeLessThan(l.indexOf(again)); expect(l[0]).toBe(quiet);
    await w.as('gil', 'seen', { list: [{ id: old[0]!, ms: 9000 }] }); w.pass(H); l = await order(w, 'gil'); expect(l[0]).toBe(again);
  });
});

describe('pesquisa e explorar', () => {
  const at = (y: number, m: number, d: number) => +new Date(y, m, d);
  it('percebe a altura e o que se quer ver, e procura só o resto', () => {
    expect(seek('fotos da Inês em agosto', T0)).toEqual({ q: 'Inês', kind: 'foto', from: at(2026, 7, 1), to: at(2026, 8, 1), when: 'agosto' });
    expect(seek('jantar da semana passada', T0)).toEqual({ q: 'jantar', from: at(2026, 10, 23), to: at(2026, 10, 30), when: 'semana passada' });
    expect(seek('bolo de ontem', T0)).toMatchObject({ q: 'bolo', from: at(2026, 10, 30), to: at(2026, 11, 1) }); expect(seek('arraial de junho de 2025', T0)).toMatchObject({ q: 'arraial', from: at(2025, 5, 1), to: at(2025, 6, 1) });
    expect(seek('Nazaré 2024', T0)).toMatchObject({ q: 'Nazaré', from: at(2024, 0, 1), to: at(2025, 0, 1) }); expect(seek('vídeos do rancho', T0)).toEqual({ q: 'rancho', kind: 'video' }); expect(seek('festa de dezembro', new Date(2026, 5, 10).getTime())).toMatchObject({ from: at(2025, 11, 1) });
  });
  it('não estraga o que é nome, etiqueta ou palavra sozinha', () => { for (const q of ['25 de abril', 'ponte 25 de Abril', 'agosto', 'ontem', 'fotos', 'fotos de ontem', '#agosto', '@ana', 'curso de fotografia', 'Rua 1 de Maio', 'marços', 'jantar 🎉 ontem', 'Expo 2098', 'mesa']) expect(seek(q, T0), q).toBeUndefined(); });
  it('comunidades e etiquetas com a tua gente vêm primeiro', async () => {
    const w = world(['ana', 'rui', 'eva', 'gil', 'ivo', 'leo']); await w.befriend('ana', 'rui'); const mk = (who: string, name: string) => w.as(who, 'createGroup', { ...group, name }).then((g) => g.id), big = await mk('eva', 'Caminhadas do Norte'), pals = await mk('rui', 'Caminhadas do Minho'), mine = await mk('gil', 'Caminhadas do Sul');
    for (const u of ['gil', 'ivo', 'leo']) await w.as(u, 'joinGroup', { id: big }); await w.as('ana', 'joinGroup', { id: mine }); for (const u of ['eva', 'gil', 'ivo']) await w.post(u, 'Olha #serraverde'); await w.post('rui', 'Olha #serradagardunha');
    const r = await w.as('ana', 'search', { q: 'caminhadas' }); expect(r.groups.map((g) => g.id)).toEqual([mine, pals, big]); expect((await w.as('ana', 'search', { q: 'serra' })).tags).toEqual(['serradagardunha', 'serraverde']); expect((await w.as('leo', 'search', { q: 'serra' })).tags).toEqual(['serraverde', 'serradagardunha']);
  });
  it('o luto e quem está mal não vão parar ao Explorar nem às tendências', async () => {
    const w = world(); await w.post('rui', 'O meu avô faleceu ontem #familia'); await w.post('eva', 'Já não aguento mais viver #familia'); const ok = await w.post('eva', 'Domingo em casa #familia'); expect((await w.as('gil', 'getOutside', {})).items.map((p) => p.id)).toEqual([ok]); expect((await w.as('gil', 'getTrends', undefined)).find((k) => k.tag === 'familia')).toMatchObject({ people: 1, posts: 1 });
  });
  it('separa quem está em risco de quem exagera', () => {
    for (const x of ['Quero morrer', 'só penso em matar-me', 'vou acabar com tudo', 'Não quero viver', 'já não aguento mais viver', 'Apetece-me desaparecer para sempre']) expect(distress(x), x).toBe(true);
    for (const x of ['Vou morrer de riso', 'quero morrer de vergonha', 'vou matar-me a estudar', 'vou acabar com tudo o que há no frigorífico', 'Não quero viver em Lisboa', 'morreu o telemóvel']) expect(distress(x), x).toBe(false);
    expect(seeksHelp('suicídio')).toBe('vida'); expect(seeksHelp('café em Braga')).toBeUndefined(); expect(sore('Os meus pêsames à família')).toBe(true);
  });
});

describe('recordações, cápsulas, desafios e guardados', () => {
  it('não lembra o luto nem quem já não é amigo', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.befriend('ana', 'eva'); const p = [await w.post('ana', 'O funeral da avó foi hoje'), await w.post('ana', 'Praia com a Eva', { tagged: ['eva'] }), await w.post('ana', 'Praia com o Rui', { tagged: ['rui'] })]; w.pass(365 * D);
    const seen = async () => (await w.as('ana', 'getMemories', undefined)).years.flatMap((y) => y.posts.map((k) => k.id)); expect((await seen()).sort()).toEqual([p[1], p[2]].sort()); await w.as('ana', 'setFriend', { who: 'rui', on: false }); expect(await seen()).toEqual([p[1]]);
    w.tick(); expect(w.got('ana', 'memoria').map((n) => n.text)).toEqual(['Praia com a Eva']);
  });
  it('a uma semana de abrir, chama quem ainda não pôs nada na cápsula', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.befriend('ana', 'eva'); const { id } = await w.as('ana', 'saveCapsule', { title: 'Verão', open: T0 + 20 * D, with: ['rui', 'eva'], text: 'Olá', media: [] }); await w.as('eva', 'addToCapsule', { id, text: 'Eu também', media: [] });
    w.tick(); w.pass(10 * D); w.tick(); expect(w.got('rui', 'capsulaFalta')).toHaveLength(0); w.pass(4 * D); w.tick(); w.pass(2 * H); w.tick(); expect(w.got('rui', 'capsulaFalta').map((n) => n.name)).toEqual(['Verão']); for (const u of ['ana', 'eva']) expect(w.got(u, 'capsulaFalta')).toHaveLength(0);
  });
  it('quando o desafio acaba, quem participou sabe quantos foram', async () => {
    const w = world(), g = (await w.as('ana', 'createGroup', group)).id; for (const u of ['rui', 'eva', 'gil']) await w.as(u, 'joinGroup', { id: g }); const { id } = await w.as('ana', 'saveChallenge', { group: g, title: 'Janelas', about: '', kind: 'fotografia', days: 3 }); await w.post('rui', 'Uma', { group: g, challenge: id }); await w.post('rui', 'Duas', { group: g, challenge: id }); await w.post('eva', 'Três', { group: g, challenge: id });
    w.tick(); w.pass(3 * D + H); w.tick(); w.pass(2 * H); w.tick(); expect(w.got('rui', 'desafioFim').map((n) => n.text)).toEqual(['Participaram 2 pessoas, com 3 publicações. Vai ver o que fizeram.']); expect(w.got('eva', 'desafioFim')).toHaveLength(1); expect(w.got('gil', 'desafioFim')).toHaveLength(0);
  });
  it('um encontro guardado lembra na véspera, se ainda não se disse nada', async () => {
    const w = world(), { id } = await w.as('ana', 'saveEvent', event), p = await w.post('ana', 'Venham daí', { event: id }); for (const u of ['rui', 'eva']) await w.as(u, 'save', { id: p, on: true }); await w.as('eva', 'rsvp', { id, state: 'nao' }); w.pass(1.2 * D); w.tick(); w.pass(6e4); w.tick();
    expect(w.got('rui', 'vespera').map((n) => n.text)).toEqual(['Guardaste este encontro e ainda não disseste se vais.']); expect(w.got('eva', 'vespera')).toHaveLength(0);
  });
  it('ao guardar, diz em que coleção fica bem', async () => {
    const w = world(), box = (await w.as('gil', 'saveBox', { name: 'Da Ana' })).id, ids = []; for (const x of ['um', 'dois', 'três', 'quatro']) ids.push(await w.post('ana', x)); for (const id of ids.slice(0, 2)) expect(await w.as('gil', 'save', { id, on: true, box })).toEqual({}); expect(await w.as('gil', 'save', { id: ids[3]!, on: true })).toEqual({}); await w.as('gil', 'save', { id: ids[3]!, on: false });
    await w.as('gil', 'save', { id: ids[2]!, on: true, box }); expect(await w.as('gil', 'save', { id: ids[3]!, on: true })).toEqual({ fit: { id: box, name: 'Da Ana' } }); expect(await w.as('gil', 'save', { id: await w.post('rui', 'outra'), on: true })).toEqual({});
  });
});

describe('pessoas', () => {
  it('um pedido de uma conta nova sem ninguém em comum diz-se', async () => {
    const w = world(); w.pass(60 * D); w.add('novo'); await w.befriend('ana', 'eva'); await w.as('novo', 'setFriend', { who: 'ana', on: true }); await w.as('rui', 'setFriend', { who: 'ana', on: true }); const of = async (u: string) => (await w.as('ana', 'getPeople', undefined)).find((p) => p.id === u);
    expect(await of('novo')).toMatchObject({ friendship: 'recebido', fresh: true }); expect(await of('rui')).not.toHaveProperty('fresh'); await w.befriend('novo', 'eva'); expect(await of('novo')).not.toHaveProperty('fresh');
  });
  it('quem deixei de ter como amigo não me volta a ser sugerido', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.befriend('rui', 'eva'); await w.befriend('ana', 'eva'); await w.as('ana', 'setFriend', { who: 'rui', on: false }); const ids = async (u: string) => (await w.as(u, 'suggestPeople', undefined)).map((p) => p.id); expect(await ids('ana')).not.toContain('rui'); expect(await ids('rui')).toContain('ana');
  });
  it('uma conta de quem tem menos de 16 nasce calada à noite', () => { const w = world(); w.add('mia', '2012-06-01'); expect(w.db.users.get('mia')!.settings.silencio).toEqual({ de: 22, ate: 7 }); expect(w.db.users.get('ana')!.settings.silencio).toBeUndefined(); });
});

describe('moderação e ajuda', () => {
  const report = (w: ReturnType<typeof world>, u: string, target: string, reason: In<'report'>['reason'] = 'spam') => w.as(u, 'report', { what: 'publicacao', target, reason, note: '' }), heavy = (w: ReturnType<typeof world>, u: string) => w.db.reports.by('by', u).at(-1)!.weight;
  it('amigos que denunciam a mesma coisa na mesma hora contam como um', async () => {
    const w = world(); await w.befriend('rui', 'eva'); const id = await w.post('ana', 'Vendo tudo'); await report(w, 'rui', id); const base = heavy(w, 'rui'); await report(w, 'eva', id); expect(heavy(w, 'eva')).toBe(base); await report(w, 'gil', id); expect(heavy(w, 'gil')).toBe(base + 15);
    const other = await w.post('ana', 'Outra coisa'); await report(w, 'rui', other); w.pass(5 * H); await report(w, 'eva', other); expect(heavy(w, 'eva')).toBe(base + 15);
  });
  it('quem denuncia sempre sem razão passa menos à frente, menos quando há perigo', async () => {
    const w = world(); await report(w, 'gil', await w.post('ana', 'zero')); const base = heavy(w, 'gil'); for (let k = 0; k < 5; k++) await report(w, 'rui', await w.post('ana', `texto ${k}`)); for (const r of w.db.reports.by('by', 'rui')) w.db.reports.patch(r.id, { state: 'fechada', decision: 'nada', closed: w.now() });
    const id = await w.post('ana', 'mais uma'); await report(w, 'rui', id); expect(heavy(w, 'rui')).toBe(Math.round(base / 2)); const risk = await w.post('ana', 'outra ainda'); await report(w, 'rui', risk, 'violencia'); expect(heavy(w, 'rui')).toBeGreaterThanOrEqual(60);
  });
  it('denúncias abertas impedem a sugestão mas mantêm o acesso direto', async () => {
    const w = world(), a = await w.post('ana', 'Compra já'), b = await w.post('ana', 'Dia difícil'); await report(w, 'gil', a); await report(w, 'gil', b, 'autolesao'); const ids = (await w.as('gil', 'getFeed', { scope: 'paraTi' })).items.map((p) => p.id); expect(ids).not.toContain(b); expect(ids).not.toContain(a); expect((await w.as('gil','getPost',{id:b})).id).toBe(b);
  });
  it('quem pode estar mal recebe uma palavra, no máximo uma vez por mês e sem saber de quem veio', async () => {
    const w = world(), one = await w.post('ana', 'Dia difícil'), two = await w.post('ana', 'Outro dia difícil'); await report(w, 'gil', one, 'autolesao'); await report(w, 'eva', two, 'autolesao'); const l = w.got('ana', 'apoio'); expect(l).toHaveLength(1); expect(l[0]!.text).toContain('1411'); expect(JSON.stringify(await w.as('ana', 'getNotices', undefined))).not.toMatch(/gil|denúnci/i);
    w.pass(31 * D); await report(w, 'rui', two, 'autolesao'); expect(w.got('ana', 'apoio')).toHaveLength(2);
  });
  it('apoio e proteção não revelam sofrimento ou vitimização fora da lista privada', async () => {
    const w=world(), push: unknown[]=[], live: unknown[]=[];
    const env=w.ctx('ana').env; env.push=(to,n)=>push.push({to,n}); env.emit=(to,e)=>live.push({to,e});
    const p=await w.post('ana','Hoje está difícil');
    push.length=0; live.length=0;
    await report(w,'gil',p,'autolesao');
    expect(w.got('ana','apoio')).toHaveLength(1);
    expect(w.got('ana','apoio')[0]!.text).toContain('112');
    expect(w.db.users.get('ana')!.status).toBe('ativa');
    expect(push).toEqual([]);
    expect(JSON.stringify(live)).not.toMatch(/1411|Há quem te queira ouvir|\/regras#risco/);
    notify(w.ctx('sistema'),'ana','escudo',{href:'/ajuda#bullying',text:'Apoio individual'});
    expect(w.got('ana','escudo')).toHaveLength(1); expect(push).toEqual([]);
    expect(JSON.stringify(live)).not.toContain('Não tens de aguentar isto');
    notify(w.ctx('sistema'),'ana','termos',{href:'/termos'});
    expect(push).toHaveLength(1);
  });
  it('o mesmo assunto no mesmo dia continua no pedido aberto', async () => {
    const w = world(), help = (title: string, more: Partial<In<'openHelpRequest'>> = {}) => w.as('ana', 'openHelpRequest', { kind: 'support', category: 'conta', title, body: 'Não consigo mudar o nome do perfil.', ...more }), a = await help('Mudar o nome'); expect(await help('Ainda o nome')).toEqual({ id: a.id, joined: true }); expect((await w.as('ana', 'getMyHelpRequests', undefined))).toHaveLength(1); expect(JSON.stringify(w.db.opsRecords.get(a.id)!.history)).toContain('Ainda o nome');
    expect((await help('Erro ao abrir', { category: 'erro' })).id).not.toBe(a.id); w.pass(2 * D); expect((await help('Outra vez o nome')).id).not.toBe(a.id); const p = { kind: 'privacidade', category: 'acesso' } as const; expect((await help('Quero os dados', p)).id).not.toBe((await help('Quero os dados já', p)).id);
  });
});
