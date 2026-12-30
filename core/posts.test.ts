import { describe, expect, it } from 'vitest';
import { call, type In, type OpName, type Out } from './index';
import type { Ctx, Env } from './ctx';
import { createUser } from './people';
import { createDb } from './store';
import { tick } from './tick';

const T0 = new Date(2026, 11, 1, 12).getTime(), H = 36e5, D = 864e5;
function world(people = ['ana', 'rui', 'eva', 'gil']) {
  const db = createDb(); let now = T0;
  const env: Env = { online: () => false, emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: (_, fn) => fn() };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => call(ctx(me), name, input) as Promise<Out<K>>;
  people.forEach((h) => createUser(ctx(''), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth: '1990-05-05', id: h }));
  const befriend = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  const told = (who: string) => db.notices.by('user', who).map((n) => n.kind), post = async (who: string, text: string, more: Partial<In<'publish'>> = {}) => { now += 1000; return (await as(who, 'publish', { text, audience: 'publico', media: [], ...more })).id; };
  return { db, as, ctx, befriend, told, post, pass: (ms: number) => { now += ms; tick(ctx('sistema')); }, now: () => now };
}

describe('publicações', () => {
  it('esconder de alguém vale em todo o lado e em todas as partes do fio', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.befriend('ana', 'eva'); const id = await w.post('ana', 'Festa surpresa do Rui', { audience: 'amigos', but: ['rui'], more: [{ text: 'Às oito', media: [] }], tagged: ['rui', 'eva'] });
    await expect(w.as('rui', 'getPost', { id })).rejects.toThrow(/já não está cá/); expect((await w.as('rui', 'getPosts', { author: 'ana' })).items).toEqual([]); expect(w.told('rui')).not.toContain('marcado');
    expect((await w.as('eva', 'getThread', { id })).items).toHaveLength(1); expect((await w.as('eva', 'getPost', { id })).but).toBeUndefined(); expect((await w.as('ana', 'getPost', { id })).but!.map((k) => k.id)).toEqual(['rui']);
    await w.as('ana', 'editPost', { id, but: [] }); expect((await w.as('rui', 'getThread', { id })).items).toHaveLength(1);
  });
  it('A seguir só inclui autores seguidos, por ordem de publicação e com a audiência respeitada', async () => {
    const w = world();
    await w.as('ana', 'follow', { who: 'rui', on: true });
    const first = await w.post('rui', 'A primeira');
    await w.post('eva', 'Outra pessoa');
    await w.post('rui', 'Só amigos', { audience: 'amigos' });
    const last = await w.post('rui', 'A última');
    const timeline = async () => (await w.as('ana', 'getFeed', { scope: 'aSeguir' })).items.map(p => p.id);
    expect(await timeline()).toEqual([last, first]);
    await w.as('ana', 'follow', { who: 'rui', on: false });
    expect(await timeline()).toEqual([]);
  });
  it('Para ti: espaça a mesma pessoa e não repete o que já mostrou', async () => {
    const w = world(['ana', 'rui', 'eva', 'gil', 'zoe']); for (const k of ['rui', 'eva', 'gil', 'zoe']) await w.befriend('ana', k);
    for (let i = 0; i < 3; i++) await w.post('rui', `rui ${i}`); const e = await w.post('eva', 'eva 0'); await w.post('gil', 'gil 0'); await w.post('eva', 'eva 1'); await w.post('gil', 'gil 1'); await w.as('zoe', 'repost', { id: e, on: true });
    const items = (await w.as('ana', 'getFeed', { scope: 'paraTi' })).items, by = items.map((p) => (p.repostOf ?? p).author.id), ids = items.map((p) => (p.repostOf ?? p).id);
    expect(new Set(ids).size).toBe(ids.length); for (let i = 1; i < by.length - 1; i++) expect(by[i]).not.toBe(by[i - 1]);
  });
  it('Para ti: vem por partes, sem saltar nem repetir ao mudar de página', async () => {
    const w = world(['ana', 'rui', 'eva', 'gil', 'zoe', 'max']); await w.befriend('ana', 'rui'); await w.befriend('ana', 'eva'); const g = (await w.as('max', 'createGroup', { name: 'Horta', about: '', rules: [], topic: '', privacy: 'publico', askJoin: false, askPost: false, tone: 1 })).id; await w.as('ana', 'joinGroup', { id: g });
    for (let i = 0; i < 6; i++) { await w.post('rui', `rui ${i}`); await w.post('eva', `eva ${i}`); } await w.post('max', 'na horta', { group: g }); await w.post('zoe', 'olá a todos');
    const read = async () => { const out: { id: string; part: string | undefined }[] = []; let after: string | undefined; do { const r = await w.as('ana', 'getFeed', { scope: 'paraTi', ...(after && { after }) }); out.push(...r.items.map((p) => ({ id: p.id, part: p.part }))); w.pass(1000); await w.as('ana', 'seen', { list: r.items.map((p) => ({ id: p.id, ms: 2000 })) }); after = r.next; } while (after); return out; };
    const one = await read(); expect(one).toHaveLength(14); expect(new Set(one.map((p) => p.id)).size).toBe(14); expect(one.map((p) => p.part)).toEqual([...Array(5).fill('gente'), 'grupos', 'novos', ...Array(7).fill('gente')]);
    // Ao voltar, o que já se viu ficou para trás e a novidade vem primeiro.
    w.pass(1000); const id = await w.post('eva', 'cheguei'), two = await read(); expect(two[0]).toEqual({ id, part: 'gente' }); expect(two.slice(1).every((p) => p.part === 'antes')).toBe(true); expect(two).toHaveLength(15);
  });
  it('Para ti: as respostas de hoje ficam no cartão da pergunta', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.post('eva', 'Broa', { daily: true }); await w.post('rui', 'Rabanadas', { daily: true }); const feed = async () => (await w.as('ana', 'getFeed', { scope: 'paraTi' })).items.map((p) => p.text);
    expect(await feed()).toEqual([]); expect((await w.as('ana', 'getDaily', undefined)).said.map((k) => [k.person.id, k.text])).toEqual([['rui', 'Rabanadas'], ['eva', 'Broa']]); w.pass(D); expect(await feed()).toContain('Rabanadas');
  });
  it('as razões dizem de onde vêm e quem fala mais comigo sobe', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.befriend('ana', 'eva'); const { id: chat } = await w.as('ana', 'openChat', { who: 'rui' });
    for (let i = 0; i < 4; i++) { await w.as('ana', 'sendMessage', { chat, text: 'olá' }); await w.as('rui', 'sendMessage', { chat, text: 'olá' }); }
    const id = await w.post('rui', 'Alguém sabe de um bom forno?'); w.pass(2 * H); const y = await w.as('ana', 'getWhy', { id }), texts = y.reasons.map((r) => r.text);
    expect(texts).toContain('Falas muito com Rui'); expect(texts.some((t) => t.includes('ainda ninguém respondeu'))).toBe(true); expect(y.reasons.find((r) => r.text.startsWith('És amigo'))!.ref).toEqual({ person: 'rui' }); expect(y.topics.map((k) => k.name)).toContain('comida');
    await w.as('eva', 'comment', { post: id, text: 'O da esquina' }); expect((await w.as('ana', 'getWhy', { id })).reasons.map((r) => r.text)).toContain('Eva comentou');
  });
  it('sondagem com nomes: só se veem depois de votar, e no fim diz-se o resultado', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const id = await w.post('ana', 'Onde?', { poll: { options: ['Praia', 'Serra'], hours: 2, open: true } }), shut = await w.post('ana', 'E isto?', { poll: { options: ['Sim', 'Não'], hours: 2 } });
    await w.as('rui', 'vote', { id, options: ['a'] }); await expect(w.as('eva', 'getVoters', { id })).rejects.toThrow(/Vota primeiro/); expect((await w.as('rui', 'getVoters', { id })).map((o) => o.people.map((p) => p.id))).toEqual([['rui'], []]); await expect(w.as('ana', 'getVoters', { id: shut })).rejects.toThrow(/ninguém sabe quem votou/);
    w.pass(3 * H); w.pass(6e4); expect(w.told('rui').filter((k) => k === 'sondagem')).toHaveLength(1); expect(w.db.notices.by('user', 'ana').find((n) => n.kind === 'sondagem')).toMatchObject({ name: 'Praia (100%)' }); expect(w.told('eva')).not.toContain('sondagem');
  });
  it('pergunta: quem perguntou escolhe a resposta, que passa para cima e é avisada', async () => {
    const w = world(), id = await w.post('ana', 'Quem arranja relógios?', { question: true }), a = await w.as('rui', 'comment', { post: id, text: 'Não sei' }), b = await w.as('eva', 'comment', { post: id, text: 'O senhor Lino' }); await w.as('ana', 'react', { id: a.id, kind: 'gosto' });
    await expect(w.as('rui', 'setComment', { id: b.id, best: true })).rejects.toThrow(/Só quem publicou/); await w.as('ana', 'setComment', { id: b.id, best: true });
    const c = await w.as('gil', 'getComments', { post: id }); expect(c.map((k) => [k.id, k.best, k.loved])).toEqual([[b.id, true, false], [a.id, false, true]]); expect(w.told('eva')).toContain('escolhida'); expect((await w.as('gil', 'getPost', { id })).answered).toBe(true);
    await w.as('eva', 'deleteComment', { id: b.id }); expect((await w.as('gil', 'getPost', { id })).answered).toBe(false);
  });
  it('lembrete: guarda, avisa uma vez à hora e continua guardada', async () => {
    const w = world(), id = await w.post('ana', 'Receita de rabanadas'); await expect(w.as('rui', 'save', { id, on: true, remind: T0 - 1 })).rejects.toThrow(/próximo ano/); await w.as('rui', 'save', { id, on: true, remind: w.now() + H });
    expect((await w.as('rui', 'getPosts', { show: 'lembretes' })).items).toHaveLength(1); w.pass(2 * H); w.pass(H); expect(w.told('rui')).toEqual(['guardado']); expect(await w.as('rui', 'getPost', { id })).toMatchObject({ saved: true }); expect((await w.as('rui', 'getPosts', { show: 'lembretes' })).items).toHaveLength(0);
    expect((await w.as('rui', 'getPosts', { show: 'guardadas', q: 'rabanadas ana' })).items).toHaveLength(1); expect((await w.as('rui', 'getPosts', { show: 'guardadas', q: 'bolo' })).items).toHaveLength(0);
  });
  it('marcações por aceitar não aparecem no perfil', async () => {
    const w = world(); await w.as('rui', 'updateSettings', { marcas: 'pedir' }); const id = await w.post('ana', 'Com o Rui', { tagged: ['rui'] }), mine = async () => (await w.as('eva', 'getPosts', { author: 'rui', show: 'marcado' })).items.length;
    expect(await mine()).toBe(0); expect((await w.as('rui', 'getPost', { id })).tagAsked).toBe(true); await w.as('rui', 'answerTag', { id, on: true }); expect(await mine()).toBe(1);
    await w.as('ana', 'editPost', { id, tagged: ['rui', 'eva'] }); expect(w.told('eva')).toContain('marcado'); expect((await w.as('ana', 'getPost', { id })).tagged!.map((p) => p.id)).toEqual(['rui', 'eva']);
  });
  it('marcações em imagem respeitam pedido de aceitação, bloqueios e edição',async()=>{
    const w=world();await w.as('rui','updateSettings',{marcas:'pedir'});w.db.media.put({id:'tag-photo',owner:'ana',kind:'foto',mime:'image/jpeg',name:'foto',size:1,at:w.now()});
    const m={id:'tag-photo',kind:'foto' as const,tags:[{user:'rui',x:0.4,y:0.5},{user:'desconhecido',x:0.2,y:0.3}]};const id=await w.post('ana','Foto',{media:[m]});
    const see=async(who:string)=>(await w.as(who,'getPost',{id})).media[0]!;
    expect((await see('eva')).people).toBeUndefined();expect((await see('eva')).tags).toBeUndefined();expect((await see('ana')).tags?.map(k=>k.user)).toEqual(['rui']);expect((await see('rui')).people?.map(k=>k.person.id)).toEqual(['rui']);
    await w.as('rui','answerTag',{id,on:true});expect((await see('eva')).people?.map(k=>k.person.id)).toEqual(['rui']);expect((await see('eva')).tags).toBeUndefined();
    await w.as('eva','block',{who:'rui',on:true});expect((await see('eva')).people).toBeUndefined();expect((await w.as('eva','getPosts',{author:'rui',show:'marcado'})).items).toEqual([]);
    await w.befriend('ana','gil');w.db.users.patch('gil',{birth:'2012-01-01'});await w.as('ana','editPost',{id,media:[{...m,tags:[{user:'gil',x:0.5,y:0.5}]}]});expect((await w.as('ana','getPost',{id})).audience).toBe('amigos');expect(w.db.posts.get(id)?.tagAsked).toContain('gil');expect((await w.as('gil','getMe',undefined)).settings.marcas).toBe('pedir');await expect(w.as('gil','updateSettings',{marcas:'logo'})).rejects.toThrow();
  });
  it('guarda as perguntas da semana e não conta dias seguidos', async () => {
    const w = world(); await w.post('ana', 'A minha', { daily: true }); w.pass(D); await w.post('ana', 'Outra', { daily: true }); w.pass(D); const d = await w.as('ana', 'getDaily', undefined); expect(d).toMatchObject({ mine: false }); expect(d).not.toHaveProperty('row'); expect(d.past).toHaveLength(28); expect((await w.as('rui', 'getPosts', { show: 'pergunta', back: 1 })).items.map((p) => p.text)).toEqual(['Outra']);
  });
  it('mostra quem republicou e o que se disse por cima', async () => {
    const w = world(), id = await w.post('ana', 'Olá'); await w.as('rui', 'repost', { id, on: true }); await w.post('eva', 'Subscrevo', { quote: id }); const r = await w.as('gil', 'getReposts', { id }); expect(r.people.map((p) => p.id)).toEqual(['rui']); expect(r.quotes.map((p) => p.text)).toEqual(['Subscrevo']);
  });
});
describe('editar e anular', () => {
  it('retira e reordena fotografias sem deixar juntar outras, e não deixa a publicação vazia', async () => {
    const w = world(), file = (id: string) => { w.db.media.put({ id, owner: 'ana', kind: 'foto', mime: '', name: id, size: 1, at: w.now() }); return { id, kind: 'foto' as const }; }, [a, b, c] = [file('a'), file('b'), file('c')], id = await w.post('ana', '', { media: [a, b] });
    await w.as('ana', 'editPost', { id, media: [{ ...b, filter: 'calor|110,95,120', alt: 'O rio' }, a, c] }); const p = await w.as('rui', 'getPost', { id }); expect(p.media.map((m) => [m.id, m.filter, m.alt])).toEqual([['b', 'calor|110,95,120', 'O rio'], ['a', undefined, undefined]]);
    await w.as('ana', 'editPost', { id, media: [b] }); expect(w.db.media.has('a')).toBe(false); await expect(w.as('ana', 'editPost', { id, media: [] })).rejects.toThrow(/vazia/);
  });
  it('anular devolve a rascunho e apaga os avisos, mas só nos primeiros minutos', async () => {
    const w = world(); await w.befriend('ana', 'rui'); w.db.notices.all().forEach((n) => w.db.notices.del(n.id)); const id = await w.post('ana', 'Olá @rui'); expect(w.told('rui')).toEqual(['mencao']); await w.as('ana', 'setPost', { id, do: 'recolher' }); expect(w.told('rui')).toEqual([]); await expect(w.as('rui', 'getPost', { id })).rejects.toThrow(); expect((await w.as('ana', 'getPosts', { show: 'rascunhos' })).items).toHaveLength(1);
    const old = await w.post('ana', 'Antiga'); w.pass(H); await expect(w.as('ana', 'setPost', { id: old, do: 'recolher' })).rejects.toThrow(/tempo/);
  });
});

describe('pedidos repetidos', () => {
  const key = 'chave-de-teste-123', post = { text: 'Só uma vez', audience: 'publico' as const, media: [] };
  it('a mesma chave dá a mesma publicação, comunidade e encontro, mesmo ao mesmo tempo e muito depois', async () => {
    const w = world(), [a, b] = await Promise.all([w.as('ana', 'publish', { ...post, key }), w.as('ana', 'publish', { ...post, key })]); expect(a.id).toBe(b.id); w.pass(5 * H); expect((await w.as('ana', 'publish', { ...post, key })).id).toBe(a.id); expect(w.db.posts.by('author', 'ana')).toHaveLength(1);
    const g = { name: 'Horta', about: '', topic: '', privacy: 'publico' as const, rules: [], askJoin: false, askPost: false, tone: 1, key } as In<'createGroup'>; expect((await w.as('ana', 'createGroup', g)).id).toBe((await w.as('ana', 'createGroup', g)).id);
    const e = { name: 'Magusto', about: '', place: 'Largo', at: T0 + 9 * H, audience: 'amigos', tone: 1, key } as unknown as In<'saveEvent'>; expect((await w.as('ana', 'saveEvent', e)).id).toBe((await w.as('ana', 'saveEvent', e)).id);
    expect(w.db.groups.all()).toHaveLength(1); expect(w.db.events.all()).toHaveLength(1);
  });
  it('a chave de uma pessoa não toca no que é de outra, e uma chave estranha não entra', async () => { const w = world(); expect((await w.as('ana', 'publish', { ...post, key })).id).not.toBe((await w.as('rui', 'publish', { ...post, key })).id); await expect(w.as('ana', 'publish', { ...post, key: 'x' })).rejects.toThrow(/chave/); });
  it('a prévia desfocada só aceita cores', async () => { const w = world(); w.db.media.put({ id: 'f1', owner: 'ana', kind: 'foto', mime: 'image/jpeg', name: 'f', size: 9, at: T0 }); const tom = '00ff80'.repeat(12), { id } = await w.as('ana', 'publish', { ...post, media: [{ id: 'f1', kind: 'foto', tom }] }); expect((await w.as('rui', 'getPost', { id })).media[0]!.tom).toBe(tom); await expect(w.as('ana', 'publish', { ...post, media: [{ id: 'f1', kind: 'foto', tom: 'url(x)' }] })).rejects.toThrow(); });
});

it('oculta o nome pessoal de fotos novas e legadas, mantendo anexos deliberados',async()=>{const w=world();w.db.media.put({id:'privphoto',owner:'ana',kind:'foto',mime:'image/jpeg',name:'Casa-Ana-Rua-Sintetica.jpg',size:1,at:w.now()});w.db.media.put({id:'docfile',owner:'ana',kind:'ficheiro',mime:'application/pdf',name:'Documento.pdf',size:1,at:w.now()});const id=await w.post('ana','Foto',{media:[{id:'privphoto',kind:'foto'},{id:'docfile',kind:'ficheiro'}]});expect((await w.as('rui','getPost',{id})).media.map(m=>m.name)).toEqual(['fotografia.jpg','Documento.pdf']);const p=w.db.posts.get(id)!;w.db.posts.patch(id,{media:p.media.map(m=>m.id==='privphoto'?{...m,name:'Casa-Ana-Rua-Sintetica.jpg'}:m)});expect((await w.as('rui','getPost',{id})).media[0]!.name).toBe('fotografia.jpg');});
