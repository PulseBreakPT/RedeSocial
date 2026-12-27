import { describe, expect, it } from 'vitest';
import { call, type In, type OpName, type Out } from './index';
import type { Ctx, Env } from './ctx';
import { createUser } from './people';
import { createDb } from './store';
import { tick } from './tick';

const H = 36e5, D = 24 * H, T0 = Date.UTC(2026, 11, 1, 12), open = { audience: 'publico' as const, media: [] };
function world() {
  const db = createDb(); let now = T0; const env: Env = { online: () => false, emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: (_, fn) => fn() };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => call(ctx(me), name, input) as Promise<Out<K>>, pass = (ms: number) => { now += ms; tick(ctx('sistema')); };
  for (const h of ['ana', 'rui', 'eva', 'gil']) createUser(ctx(''), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth: '1990-05-05', id: h });
  const befriend = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  const post = async (me: string, text: string, more: object = {}) => { now += 1000; return (await as(me, 'publish', { ...open, text, ...more } as In<'publish'>)).id; };
  const event = (me: string, more: object = {}) => as(me, 'saveEvent', { name: 'Jantar de Natal', about: 'Traz o que quiseres', at: now + D, place: 'Évora', audience: 'publico', tone: 1, ...more } as In<'saveEvent'>);
  const group = (me: string, more: object = {}) => as(me, 'createGroup', { name: 'Vizinhos', about: '', rules: ['Respeito'], topic: 'bairro', privacy: 'publico', askJoin: false, askPost: false, tone: 1, ...more } as In<'createGroup'>);
  return { db, as, pass, befriend, post, event, group, now: () => now };
}

describe('denunciar', () => {
  it('eventos, comunidades e canais podem ser denunciados', async () => {
    const w = world(), e = await w.event('rui'), g = await w.group('rui'); await w.as('ana', 'report', { what: 'evento', target: e.id, reason: 'burla', note: '' }); await w.as('ana', 'report', { what: 'grupo', target: g.id, reason: 'odio', note: '' });
    expect(w.db.reports.all().map((r) => [r.what, r.owner]).sort()).toEqual([['evento', 'rui'], ['grupo', 'rui']]);
    const c = w.db.chats.by('group', g.id)[0]!; await expect(w.as('ana', 'report', { what: 'canal', target: c.id, reason: 'spam', note: '' })).rejects.toThrow('faz parte');
  });
  it('repor recomendações respeita as ocultações de denúncias e permite desfazer expressamente',async()=>{
    const w=world(),p=await w.post('rui','Relato sintético'),other=await w.post('eva','Outra publicação');
    await w.befriend('ana','rui');await w.befriend('ana','eva');
    await w.as('ana','report',{what:'publicacao',target:p,reason:'assedio',note:'Relato'});
    await w.as('ana','notInterested',{id:other});
    await w.as('ana','resetFeed',undefined as never);
    expect((await w.as('ana','getHidden',undefined)).posts.map(x=>x.id)).toEqual([p]);
    expect((await w.as('ana','getFeed',{scope:'paraTi'})).items.some(x=>x.id===p)).toBe(false);
    expect((await w.as('ana','getPost',{id:p})).id).toBe(p); // acesso deliberado, não recomendação
    await w.as('ana','notInterested',{id:p,undo:true});await w.as('ana','resetFeed',undefined as never);
    expect((await w.as('ana','getHidden',undefined)).posts).toEqual([]);
    await w.as('ana','report',{what:'publicacao',target:p,reason:'assedio',note:'Relato'});
    expect(w.db.reports.by('by','ana').filter(r=>r.target===p)).toHaveLength(1);
    expect((await w.as('ana','getHidden',undefined)).posts.map(x=>x.id)).toEqual([p]);
  });
  it('denúncias de preocupação com autolesão não ocultam automaticamente a publicação',async()=>{
    const w=world(),p=await w.post('rui','Pedido de apoio de teste');
    await w.as('ana','report',{what:'publicacao',target:p,reason:'autolesao',note:''});await w.as('ana','resetFeed',undefined as never);
    expect((await w.as('ana','getHidden',undefined)).posts).toEqual([]);
  });
  it('um evento só para convidados não se denuncia por adivinhação', async () => { const w = world(), e = await w.event('rui', { audience: 'convidados' }); await expect(w.as('ana', 'report', { what: 'evento', target: e.id, reason: 'spam', note: '' })).rejects.toThrow(); });
  it('a equipa pergunta, a pessoa responde, e a segunda revisão é de outra pessoa', async () => {
    const w = world(); w.db.users.patch('eva', { role: 'moderador' }); w.db.users.patch('gil', { role: 'moderador' }); const p = await w.post('rui', 'Compra aqui'); await w.as('ana', 'report', { what: 'publicacao', target: p, reason: 'spam', note: '' }); const r = w.db.reports.all()[0]!.id;
    await w.as('eva', 'setCase', { id: r, take: true, level: 3 }); await w.as('eva', 'askReporter', { id: r, text: 'O que viste?' }); await w.as('ana', 'addToReport', { id: r, text: 'Está em todo o lado' }); await expect(w.as('rui', 'addToReport', { id: r, text: 'Não fui' })).rejects.toThrow('não é tua');
    expect(w.db.reports.get(r)!.talk).toHaveLength(2); await w.as('eva', 'decide', { id: r, do: 'remover', why: 'Publicidade' } as unknown as In<'decide'>); expect(w.db.posts.get(p)!.status).toBe('removido');
    await w.as('gil', 'reviewCase', { id: r, why: 'Ver outra vez' }); expect(w.db.posts.get(p)!.status).toBe('publicado'); await expect(w.as('eva', 'decide', { id: r, do: 'remover', why: 'Publicidade' } as unknown as In<'decide'>)).rejects.toThrow('outra pessoa');
  });
});

describe('publicações', () => {
  it('encerrar a sondagem fecha os votos e avisa quem votou', async () => {
    const w = world(), p = await w.post('rui', 'Onde?', { poll: { options: ['Tasca', 'Casa'], hours: 24 } }); const o = w.db.posts.get(p)!.poll!.options[0]!; await w.as('ana', 'vote', { id: p, options: [o.id] }); await expect(w.as('ana', 'setPost', { id: p, do: 'encerrar' })).rejects.toThrow();
    await w.as('rui', 'setPost', { id: p, do: 'encerrar' }); expect(w.db.posts.get(p)!.poll!.until!).toBeLessThan(w.now()); await expect(w.as('eva', 'vote', { id: p, options: [o.id] })).rejects.toThrow(); expect(w.db.notices.by('user', 'ana').some((n) => n.kind === 'sondagem')).toBe(true);
  });
  it('duplicar dá um rascunho só meu, sem ficheiros', async () => { const w = world(), p = await w.post('rui', 'Olá a todos', { place: 'Faro' }), n = await w.as('rui', 'copyPost', { id: p }); expect(w.db.posts.get(n.id)).toMatchObject({ status: 'rascunho', text: 'Olá a todos', pendingPlace: 'Faro', media: [] }); await expect(w.as('ana', 'getPost', { id: n.id })).rejects.toThrow(); await expect(w.as('ana', 'copyPost', { id: p })).rejects.toThrow('é teu'); });
  it('ver se outra pessoa vê a publicação', async () => { const w = world(); await w.befriend('ana', 'rui'); const p = await w.post('rui', 'Só amigos', { audience: 'amigos' }); expect(await w.as('rui', 'checkSight', { id: p, who: 'ana' })).toMatchObject({ sees: true, comment: true }); expect(await w.as('rui', 'checkSight', { id: p, who: 'eva' })).toMatchObject({ sees: false, why: 'audiencia' }); await expect(w.as('ana', 'checkSight', { id: p, who: 'eva' })).rejects.toThrow(); });
  it('o que escondi aparece num sítio e pode voltar', async () => { const w = world(), p = await w.post('rui', 'Chato'); await w.as('ana', 'notInterested', { id: p }); expect((await w.as('ana', 'getHidden', undefined)).posts.map((k) => k.id)).toEqual([p]); await w.as('ana', 'notInterested', { id: p, undo: true }); expect((await w.as('ana', 'getHidden', undefined)).posts).toHaveLength(0); });
  it('só não vistas: uma publicação vista antes não volta', async () => { const w = world(); await w.befriend('ana', 'rui'); const a = await w.post('rui', 'Primeira'); await w.as('ana', 'seen', { list: [{ id: a, ms: 4000 }] }); w.pass(H); const b = await w.post('rui', 'Segunda'); const f = await w.as('ana', 'getFeed', { scope: 'paraTi', fresh: true }); expect(f.items.map((k) => k.id)).toEqual([b]); });
  it('pausar as sugestões deixa só a minha gente', async () => { const w = world(); await w.befriend('ana', 'rui'); const a = await w.post('rui', 'Amigo'); await w.post('eva', 'Desconhecida'); await w.as('ana', 'updateSettings', { semSugestoes: w.now() + D } as In<'updateSettings'>); expect((await w.as('ana', 'getFeed', { scope: 'paraTi' })).items.map((k) => k.id)).toEqual([a]); });
  it('relacionadas partilham a etiqueta e nunca o que não posso ver', async () => { const w = world(), a = await w.post('rui', 'Bom #caldo verde'), b = await w.post('eva', 'Mais #caldo'); await w.post('eva', 'Segredo #caldo', { audience: 'amigos' }); expect((await w.as('ana', 'getRelated', { id: a })).map((k) => k.id)).toEqual([b]); });
});

describe('comentários', () => {
  it('o aviso leva ao comentário, as versões ficam e o autor esconde vários', async () => {
    const w = world(), p = await w.post('rui', 'Que tal?'), c = await w.as('ana', 'comment', { post: p, text: 'Bme' } as unknown as In<'comment'>), id = w.db.comments.all()[0]!.id; void c; expect(w.db.notices.by('user', 'rui')[0]!.href).toBe(`/p/${p}?c=${id}`);
    await w.as('ana', 'editComment', { id, text: 'Bem' } as unknown as In<'editComment'>); expect(w.db.comments.get(id)!.was![0]!.text).toBe('Bme'); await expect(w.as('eva', 'manyComments', { post: p, ids: [id], do: 'esconder' })).rejects.toThrow(); expect(await w.as('rui', 'manyComments', { post: p, ids: [id, 'outro'], do: 'esconder' })).toEqual({ n: 1 }); expect(w.db.comments.get(id)!.hidden).toBe(true);
  });
});

describe('guardados', () => {
  it('mover e retirar vários, ordenar e escolher a capa', async () => {
    const w = world(), a = await w.post('rui', 'Velha'), b = await w.post('rui', 'Nova'), box = await w.as('ana', 'saveBox', { name: 'Ler' }); await w.as('ana', 'save', { id: b, on: true }); w.pass(H); await w.as('ana', 'save', { id: a, on: true }); const ids = async (more: object = {}) => (await w.as('ana', 'getPosts', { show: 'guardadas', ...more })).items.map((k) => k.id);
    expect(await ids()).toEqual([a, b]); expect(await ids({ order: 'publicacao' })).toEqual([b, a]); const bid = w.db.boxes.all()[0]!.id; void box; expect(await w.as('ana', 'manySaves', { ids: [a, b], do: 'mover', box: bid })).toEqual({ n: 2 }); await w.as('ana', 'saveBox', { id: bid, name: 'Ler', cover: b }); expect(w.db.boxes.get(bid)!.cover).toBe(b);
    await expect(w.as('rui', 'manySaves', { ids: [a], do: 'mover', box: bid })).rejects.toThrow('tua'); await w.as('ana', 'manySaves', { ids: [a], do: 'retirar' }); expect(await ids()).toEqual([b]);
  });
});

describe('marcas e lembretes', () => {
  it('guardar um evento, lembrar e avisar uma só vez', async () => {
    const w = world(), e = await w.event('rui'); await w.as('ana', 'mark', { kind: 'evento', target: e.id, on: true }); expect((await w.as('ana', 'getEvents', { when: 'guardados' })).map((k) => k.id)).toEqual([e.id]); expect(await w.as('rui', 'getEvents', { when: 'guardados' })).toHaveLength(0);
    await expect(w.as('ana', 'mark', { kind: 'lembraEvento', target: e.id, on: true, when: w.now() - 1 })).rejects.toThrow('hora'); await w.as('ana', 'mark', { kind: 'lembraEvento', target: e.id, on: true, when: w.now() + H }); expect(await w.as('ana', 'getReminders', undefined)).toHaveLength(1); w.pass(2 * H); w.pass(H); expect(w.db.notices.by('user', 'ana').filter((n) => n.kind === 'guardado')).toHaveLength(1); expect(await w.as('ana', 'getReminders', undefined)).toHaveLength(0);
  });
  it('não se marca o que não se vê, e as marcas saem com a conta', async () => { const w = world(), e = await w.event('rui', { audience: 'convidados' }); await expect(w.as('ana', 'mark', { kind: 'evento', target: e.id, on: true })).rejects.toThrow(); await w.as('ana', 'mark', { kind: 'pessoa', target: 'rui', on: true }); expect((await w.as('ana', 'getKeptPeople', undefined)).map((p) => p.id)).toEqual(['rui']); await w.as('ana', 'block', { who: 'rui', on: true } as unknown as In<'block'>); expect(await w.as('ana', 'getKeptPeople', undefined)).toHaveLength(0); });
  it('um direto marcado avisa quem pediu', async () => { const w = world(), l = await w.as('rui', 'planLive', { title: 'Cantar as Janeiras', at: w.now() + D, audience: 'publico' }); await w.as('ana', 'mark', { kind: 'direto', target: l.id, on: true }); expect((await w.as('eva', 'getLives', undefined))[0]).toMatchObject({ waiting: 2, remind: false }); await expect(w.as('ana', 'dropLive', { id: l.id })).rejects.toThrow(); w.pass(D + 1); expect(w.db.notices.by('user', 'ana').some((n) => n.name === 'Cantar as Janeiras')).toBe(true); });
});

describe('perfil e avisos', () => {
  it('cada informação tem o seu público, também na pesquisa', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.as('rui', 'updateProfile', { city: 'Aveiro' } as In<'updateProfile'>); await w.as('rui', 'updateSettings', { campos: { cidade: 'amigos' }, seguidores: 'ninguem' } as In<'updateSettings'>);
    expect((await w.as('ana', 'getProfile', { who: 'rui' })).city).toBe('Aveiro'); const p = await w.as('eva', 'getProfile', { who: 'rui' }); expect([p.city, p.counts.followers]).toEqual([undefined, null]); expect((await w.as('eva', 'search', { q: 'aveiro' })).people).toHaveLength(0); expect((await w.as('rui', 'getMyChanges', undefined))[0]).toMatchObject({ what: 'city', was: '' });
  });
  it('um aviso adiado sai e volta por ver', async () => { const w = world(); await w.as('rui', 'setFriend', { who: 'ana', on: true }); const [n] = await w.as('ana', 'getNotices', undefined); await w.as('ana', 'snoozeNotice', { id: n!.id, until: w.now() + H }); expect(await w.as('ana', 'getNotices', undefined)).toHaveLength(0); w.pass(2 * H); expect(await w.as('ana', 'getNotices', undefined)).toHaveLength(1); await w.as('rui', 'deleteNotices', { ids: [n!.id] }); expect(await w.as('ana', 'getNotices', undefined)).toHaveLength(1); await w.as('ana', 'deleteNotices', { ids: [n!.id] }); expect(await w.as('ana', 'getNotices', undefined)).toHaveLength(0); });
});

describe('conversas de grupo', () => {
  const setup = async () => { const w = world(); await w.befriend('ana', 'rui'); await w.befriend('ana', 'eva'); const c = await w.as('ana', 'createChat', { people: ['rui', 'eva'], name: 'Passeio' }); for (const u of ['rui','eva']) await w.as(u,'answerGroupChat',{id:(c as {id:string}).id,on:true}); return { w, id: (c as { id: string }).id }; };
  it('entrar pela ligação pode pedir aprovação, e a ligação tem prazo', async () => {
    const { w, id } = await setup(), { invite } = await w.as('ana', 'inviteLink', { id, on: true, days: 1 }); await w.as('ana', 'updateChat', { id, ask: true } as unknown as In<'updateChat'>); expect(await w.as('gil', 'joinInvite', { invite: invite! })).toMatchObject({ waiting: true }); expect(w.db.chatMembers.has(`${id}:gil`)).toBe(false);
    await expect(w.as('rui', 'answerJoin', { id, who: ['gil'], on: true })).rejects.toThrow(); await w.as('ana', 'answerJoin', { id, who: ['gil'], on: true }); expect(w.db.chatMembers.get(`${id}:gil`)?.state).toBe('ativa'); await w.as('ana', 'setChatPerson', { id, who: 'gil', do: 'remover' } as unknown as In<'setChatPerson'>); w.pass(2 * D); await expect(w.as('gil', 'joinInvite', { invite: invite! })).rejects.toThrow('prazo');
  });
  it('permissões, dono novo e várias de uma vez', async () => {
    const { w, id } = await setup(); await w.as('ana', 'updateChat', { id, can: { soEquipa: true } } as unknown as In<'updateChat'>); await expect(w.as('rui', 'sendMessage', { chat: id, text: 'Olá' })).rejects.toThrow(); await expect(w.as('rui', 'updateChat', { id, can: {} } as unknown as In<'updateChat'>)).rejects.toThrow();
    await w.as('ana', 'setChatPerson', { id, who: 'rui', do: 'dono' }); expect(w.db.chats.get(id)!.owner).toBe('rui'); expect(w.db.chats.get(id)!.admins).toContain('ana'); expect(await w.as('eva', 'manyChats', { ids: [id], do: 'arquivar' })).toEqual({ n: 1 }); expect((await w.as('eva', 'getChats', undefined)).find((c) => c.id === id)!.archived).toBe(true); expect((await w.as('rui', 'getChats', undefined)).find((c) => c.id === id)!.archived).toBe(false);
  });
});

describe('comunidades e eventos', () => {
  it('aceitar vários pedidos e banir por uns dias', async () => {
    const w = world(), g = await w.group('ana', { askJoin: true }); for (const u of ['rui', 'eva']) await w.as(u, 'joinGroup', { id: g.id }); expect(await w.as('ana', 'setMembers', { id: g.id, who: ['rui', 'eva', 'gil'], do: 'aceitar' })).toEqual({ n: 2 }); await expect(w.as('rui', 'setMembers', { id: g.id, who: ['eva'], do: 'recusar' })).rejects.toThrow();
    await w.as('ana', 'setMember', { id: g.id, who: 'rui', do: 'banir', days: 2 }); await expect(w.as('rui', 'getGroup', { id: g.id })).rejects.toThrow(); w.pass(3 * D); expect((await w.as('rui', 'getGroup', { id: g.id })).name).toBe('Vizinhos');
  });
  it('coorganizar, chegar e ver o que mudou', async () => {
    const w = world(), e = await w.event('ana'); await w.as('rui', 'rsvp', { id: e.id, state: 'vou' } as unknown as In<'rsvp'>); await w.as('ana', 'setGuest', { id: e.id, who: 'rui', do: 'coorganizar' }); await w.as('rui', 'saveEvent', { id: e.id, name: 'Jantar de Natal', about: 'Traz o que quiseres', at: w.db.events.get(e.id)!.at, place: 'Beja', audience: 'publico', tone: 1 } as In<'saveEvent'>);
    expect((await w.as('ana', 'getEvent', { id: e.id })).log[0]).toMatchObject({ what: 'o sítio' }); await expect(w.as('rui', 'checkIn', { id: e.id, on: true })).rejects.toThrow('hora antes'); w.pass(23.5 * H); await w.as('rui', 'checkIn', { id: e.id, on: true }); expect(await w.as('ana', 'getEvent', { id: e.id })).toMatchObject({ here: 1, mineHere: false }); await expect(w.as('rui', 'setGuest', { id: e.id, who: 'ana', do: 'retirar' })).rejects.toThrow();
  });
  it('mudar só uma data não muda as seguintes', async () => {
    const w = world(), base = { name: 'Café', about: '', place: 'Tasca', audience: 'publico' as const, tone: 1, every: 'semana' as const }, at = w.now() + D, e = await w.as('ana', 'saveEvent', { ...base, at } as In<'saveEvent'>); await w.as('ana', 'saveEvent', { ...base, id: e.id, at: at + H, place: 'Jardim', only: true } as In<'saveEvent'>); w.pass(3 * D); const next = w.db.events.all().find((k) => k.at > w.now())!; expect([next.place, next.at]).toEqual(['Tasca', at + 7 * D]);
  });
});

describe('diretos', () => {
  it('modo lento, calar e tirar um comentário', async () => {
    const w = world(), r = await w.as('ana', 'startRoom', { kind: 'direto', video: false, audience: 'publico', peer: 'p1' }); await w.as('rui', 'joinRoom', { id: r.id, peer: 'p2' }); await expect(w.as('rui', 'tuneRoom', { id: r.id, slow: 5 })).rejects.toThrow(); await w.as('ana', 'tuneRoom', { id: r.id, slow: 30 }); await w.as('rui', 'sayInRoom', { id: r.id, text: 'Boas' }); await expect(w.as('rui', 'sayInRoom', { id: r.id, text: 'Boas' })).rejects.toThrow('Modo lento');
    const l = w.db.roomLines.all()[0]!; await w.as('ana', 'dropLine', { id: r.id, line: l.id }); expect(w.db.roomLines.all()).toHaveLength(0); await w.as('ana', 'tuneRoom', { id: r.id, slow: 0, hush: 'rui', on: true }); await expect(w.as('rui', 'sayInRoom', { id: r.id, text: 'Boas' })).rejects.toThrow('comentar');
  });
});

describe('histórias e vídeos', () => {
  it('muda quem vê uma história no ar, e só quem a publicou', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.as('ana', 'addStory', { text: 'Olá', tone: 0, stickers: [], audience: 'publico', secs: 8 }); const s = w.db.stories.all()[0]!, seen = async (h: string) => (await w.as(h, 'getReels', undefined as never)).flatMap((r) => r.stories.map((k) => k.id)); expect(s.secs).toBe(8); expect(await seen('rui')).toContain(s.id);
    await expect(w.as('rui', 'setStoryAudience', { id: s.id, audience: 'publico' })).rejects.toThrow(); await w.as('ana', 'setStoryAudience', { id: s.id, audience: 'proximos' }); expect(await seen('rui')).not.toContain(s.id); w.pass(25 * H); await expect(w.as('ana', 'setStoryAudience', { id: s.id, audience: 'publico' })).rejects.toThrow('passou das 24 horas');
  });
  it('ordena os destaques pela ordem pedida, e só os próprios', async () => {
    const w = world(); await w.as('ana', 'addStory', { text: 'Olá', tone: 0, stickers: [], audience: 'publico' }); const s = w.db.stories.all()[0]!; for (const name of ['Um', 'Dois']) { w.pass(1000); await w.as('ana', 'saveHighlight', { name, stories: [s.id] }); }
    const names = async () => (await w.as('ana', 'getProfile', { who: 'ana' } as never)).highlights!.map((h) => h.name), ids = w.db.highlights.all().sort((a, b) => b.at - a.at).map((h) => h.id), before = await names(); await w.as('ana', 'orderHighlights', { ids: ids.reverse() }); expect(await names()).toEqual([...before].reverse()); await expect(w.as('rui', 'orderHighlights', { ids })).rejects.toThrow('não é teu');
  });
  it('os vídeos podem ser só de amigos ou só os guardados', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const words = { lines: ['Olá'], tone: 1, style: 'corte' }, vid = (h: string) => w.post(h, 'vídeo', { short: true, words }), a = await vid('rui'), b = await vid('eva');
    const list = async (only?: 'amigos' | 'recentes' | 'guardados') => (await w.as('ana', 'getShorts', { ...(only && { only }) })).items.map((p) => p.id); expect((await list('recentes'))).toEqual([b, a]); expect(await list('amigos')).toEqual([a]); expect(await list('guardados')).toEqual([]); await w.as('ana', 'save', { id: b, on: true }); expect(await list('guardados')).toEqual([b]);
  });
});
