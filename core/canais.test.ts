import { describe, expect, it } from 'vitest';
import { canReadMedia } from './mediaAccess';
import { call, type In, type OpName, type Out } from './index';
import type { Ctx, Env } from './ctx';
import { createUser, eraseUser } from './people';
import { createDb } from './store';
import { EMOJI } from './chats';
import type { Live } from './types';

const T0 = Date.UTC(2026, 11, 1, 12), GROUP = { name: 'Largo de baixo', about: '', topic: '', privacy: 'publico' as const, rules: [], askJoin: false, askPost: false, tone: 0 };
function world(limits = false) {
  const db = createDb(), sent: { to: string[]; e: Live }[] = []; let now = T0;
  const env: Env = { online: () => false, emit: (to, e) => { sent.push({ to, e }); }, push: () => {}, dropMedia: () => {}, limits, after: (_, fn) => fn() };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => { now += 1000; return call(ctx(me), name, input) as Promise<Out<K>>; };
  for (const h of ['ana', 'rui', 'eva', 'lia']) createUser(ctx(''), { name: h, handle: h, birth: '1990-05-05', id: h });
  return { db, as, sent, ctx };
}
/** A Ana manda, o Rui é escolhido, a Eva modera mas fica de fora e a Lia é só membro. */
async function house() {
  const w = world(), { id: g } = await w.as('ana', 'createGroup', GROUP); for (const u of ['rui', 'eva', 'lia']) await w.as(u, 'joinGroup', { id: g }); await w.as('ana', 'setMember', { id: g, who: 'eva', do: 'moderador' });
  const { id: c } = await w.as('ana', 'saveChannel', { group: g, name: 'Organização', kind: 'canal', reserved: true, who: ['rui', 'estranho'] }), names = async (u: string) => (await w.as(u, 'getChannels', { group: g })).map((k) => k.name);
  return { ...w, g, c, names };
}

describe('canais reservados', () => {
  it('só os veem as pessoas escolhidas e quem administra', async () => {
    const w = await house();
    expect(w.db.chats.get(w.c)!.only).toEqual(['rui']);
    expect(await w.names('ana')).toContain('organizacao'); expect(await w.names('rui')).toContain('organizacao');
    expect(await w.names('eva')).not.toContain('organizacao'); expect(await w.names('lia')).not.toContain('organizacao');
    const mine = (await w.as('rui', 'getChannels', { group: w.g })).find((k) => k.id === w.c)!, boss = (await w.as('ana', 'getChannels', { group: w.g })).find((k) => k.id === w.c)!;
    expect(mine.reserved).toEqual({}); expect(boss.reserved).toEqual({ who: ['rui'] }); expect(mine.members).toBe(2);
  });
  it('quem fica de fora não lê, não escreve, não procura, não denuncia nem recebe avisos', async () => {
    const w = await house(); w.db.media.put({ id: 'foto', owner: 'rui', kind: 'foto', mime: '', name: 'f', size: 1, at: T0 }); w.sent.length = 0;
    const { id: m } = await w.as('rui', 'sendMessage', { chat: w.c, text: 'segredo da festa @lia', media: [{ id: 'foto', kind: 'foto' }] }) as { id: string };
    for (const u of ['eva', 'lia']) {
      await expect(w.as(u, 'getChat', { id: w.c })).rejects.toThrow(); await expect(w.as(u, 'getMessages', { chat: w.c })).rejects.toThrow(); await expect(w.as(u, 'sendMessage', { chat: w.c, text: 'olá' })).rejects.toThrow(); await expect(w.as(u, 'reactMessage', { id: m, kind: 'gosto' })).rejects.toThrow(); await expect(w.as(u, 'getChatPeople', { id: w.c })).rejects.toThrow();
      await expect(w.as(u, 'report', { what: 'canal', target: w.c, reason: 'spam', note: '' })).rejects.toThrow();
      expect(canReadMedia(w.ctx(u), 'foto')).toBe(false); expect(JSON.stringify(await w.as(u, 'searchMessages', { q: 'segredo' }))).not.toContain('segredo da');
    }
    expect(canReadMedia(w.ctx('ana'), 'foto')).toBe(true);
    expect(w.sent.filter((s) => s.e.t === 'mensagem').flatMap((s) => s.to)).not.toContain('lia'); expect(w.db.notices.by('user', 'lia').some((n) => n.kind === 'mencao')).toBe(false);
  });
  it('só quem administra reserva, e quem é retirado perde logo o acesso, também à voz', async () => {
    const w = await house(); await expect(w.as('eva', 'saveChannel', { group: w.g, name: 'x', kind: 'canal', reserved: true, who: ['eva'] })).rejects.toThrow();
    const { id: v } = await w.as('ana', 'saveChannel', { group: w.g, name: 'Voz', kind: 'voz' }), r = await w.as('lia', 'startRoom', { kind: 'voz', chat: v, peer: 'pl', video: false }); await w.as('rui', 'joinRoom', { id: r.id, peer: 'pr' }); w.sent.length = 0;
    await w.as('ana', 'saveChannel', { group: w.g, id: v, name: 'Voz', kind: 'voz', reserved: true, who: ['rui'] });
    expect(w.db.roomMembers.by('room', r.id).map((m) => m.user)).toEqual(['rui']); expect(w.sent.some((s) => s.e.t === 'parou' && s.to.includes('lia'))).toBe(true); await expect(w.as('lia', 'joinRoom', { id: r.id, peer: 'pl2' })).rejects.toThrow();
    expect((await w.as('rui', 'getRoom', { id: r.id })).members).toHaveLength(1);
    await w.as('ana', 'saveChannel', { group: w.g, id: w.c, name: 'Organização', kind: 'canal', who: ['lia'] }); await expect(w.as('rui', 'getChat', { id: w.c })).rejects.toThrow(); expect(await w.names('lia')).toContain('organizacao');
  });
  it('ao abrir a todos, o que se disse em privado continua só para quem lá estava', async () => {
    const w = await house(); await w.as('rui', 'sendMessage', { chat: w.c, text: 'conversa antiga' }); await w.as('ana', 'saveChannel', { group: w.g, id: w.c, name: 'Organização', kind: 'canal', reserved: false }); await w.as('rui', 'sendMessage', { chat: w.c, text: 'agora é de todos' });
    const says = async (u: string) => (await w.as(u, 'getMessages', { chat: w.c })).items.map((m) => m.text);
    expect(await says('lia')).toEqual(['agora é de todos']); expect(await says('rui')).toEqual(['conversa antiga', 'agora é de todos']);
  });
  it('quem sai da comunidade, é afastado ou apaga a conta sai também da lista', async () => {
    const w = await house(), save = () => w.as('ana', 'saveChannel', { group: w.g, id: w.c, name: 'o', kind: 'canal', who: ['rui', 'eva', 'lia'] }), list = () => w.db.chats.get(w.c)!.only; await save();
    await w.as('rui', 'leaveGroup', { id: w.g }); expect(list()).toEqual(['eva', 'lia']); await w.as('rui', 'joinGroup', { id: w.g }); expect(await w.names('rui')).not.toContain('organizacao');
    await w.as('ana', 'setMember', { id: w.g, who: 'lia', do: 'remover', reason: 'Exemplo de teste' }); expect(list()).toEqual(['eva']); eraseUser(w.ctx('eva'), 'eva'); expect(list()).toEqual([]);
  });
  it('mudar só o nome não mexe em quem entra', async () => { const w = await house(); await w.as('ana', 'saveChannel', { group: w.g, id: w.c, name: 'Equipa', kind: 'canal' }); expect(w.db.chats.get(w.c)).toMatchObject({ name: 'equipa', only: ['rui'] }); });
});
describe('categorias e forma de abrir', () => {
  it('a categoria guarda-se, muda de nome para todos os canais e desfaz-se', async () => {
    const w = await house(); for (const name of ['a', 'b']) await w.as('ana', 'saveChannel', { group: w.g, name, kind: 'canal', section: 'Jogos' }); const at = async () => (await w.as('lia', 'getChannels', { group: w.g })).map((k) => k.section);
    expect(await at()).toEqual([undefined, 'Jogos', 'Jogos']); await expect(w.as('lia', 'nameSection', { group: w.g, from: 'Jogos', to: 'x' })).rejects.toThrow(); await w.as('ana', 'nameSection', { group: w.g, from: 'Jogos', to: 'Brincar' }); expect(await at()).toEqual([undefined, 'Brincar', 'Brincar']); await w.as('ana', 'nameSection', { group: w.g, from: 'Brincar' }); expect(await at()).toEqual([undefined, undefined, undefined]);
  });
  it('abre nas publicações até quem administra dizer o contrário', async () => {
    const w = await house(); expect((await w.as('lia', 'getGroup', { id: w.g })).opens).toBeUndefined(); await expect(w.as('lia', 'updateGroup', { id: w.g, opens: 'conversa' })).rejects.toThrow(); await w.as('ana', 'updateGroup', { id: w.g, opens: 'conversa' }); expect((await w.as('lia', 'getGroup', { id: w.g })).opens).toBe('conversa');
    await w.as('ana', 'updateGroup', { id: w.g, name: 'Outro nome' }); expect((await w.as('lia', 'getGroup', { id: w.g })).opens).toBe('conversa'); await w.as('ana', 'updateGroup', { id: w.g, opens: 'publicacoes' }); expect((await w.as('lia', 'getGroup', { id: w.g })).opens).toBeUndefined();
  });
});
describe('voz e reações', () => {
  it('ao entrar noutra sala de voz sai da anterior, e o outro aparelho fica a saber', async () => {
    const w = await house(), one = await w.as('ana', 'saveChannel', { group: w.g, name: 'Uma', kind: 'voz' }), two = await w.as('ana', 'saveChannel', { group: w.g, name: 'Duas', kind: 'voz' }), who = async () => (await w.as('ana', 'getChannels', { group: w.g })).filter((k) => k.kind === 'voz').map((k) => [k.name, k.inRoom?.map((p) => p.id) ?? []]);
    const a = await w.as('rui', 'startRoom', { kind: 'voz', chat: one.id, peer: 'p1', video: false }); w.sent.length = 0; await w.as('rui', 'startRoom', { kind: 'voz', chat: two.id, peer: 'p2', video: false });
    expect(Object.fromEntries(await who())).toEqual({ uma: [], duas: ['rui'] }); expect(w.sent.some((k) => k.e.t === 'parou' && k.e.room === a.id && k.to.includes('rui'))).toBe(true);
  });
  it('a lista de canais diz quem está a falar, menos a quem está bloqueado', async () => {
    const w = await house(), { id: v } = await w.as('ana', 'saveChannel', { group: w.g, name: 'Voz', kind: 'voz' }), here = async (u: string) => (await w.as(u, 'getChannels', { group: w.g })).find((k) => k.id === v)!.inRoom?.map((p) => p.id);
    expect(await here('lia')).toBeUndefined(); const r = await w.as('rui', 'startRoom', { kind: 'voz', chat: v, peer: 'p', video: false }); await w.as('eva', 'joinRoom', { id: r.id, peer: 'q' }); expect(await here('lia')).toEqual(['rui', 'eva']);
    await w.as('eva', 'block', { who: 'lia', on: true }); expect(await here('lia')).toEqual(['rui']);
  });
  it('a mesa de sons só toca a quem está na sala, só por quem lá está, e com conta', async () => {
    const w = world(true), { id: g } = await w.as('ana', 'createGroup', GROUP); for (const u of ['rui', 'lia']) await w.as(u, 'joinGroup', { id: g }); const { id: v } = await w.as('ana', 'saveChannel', { group: g, name: 'Voz', kind: 'voz' }), r = await w.as('ana', 'startRoom', { kind: 'voz', chat: v, peer: 'p', video: false }); await w.as('rui', 'joinRoom', { id: r.id, peer: 'q' }); w.sent.length = 0;
    await w.as('rui', 'soundRoom', { id: r.id, sound: 'galo' }); expect(w.sent).toEqual([{ to: ['ana', 'rui'], e: { t: 'sala', room: r.id, sound: { who: 'rui', s: 'galo' } } }]);
    await expect(w.as('lia', 'soundRoom', { id: r.id, sound: 'galo' })).rejects.toThrow('Entra primeiro'); await expect(w.as('rui', 'soundRoom', { id: r.id, sound: 'outro' as 'galo' })).rejects.toThrow();
    await expect((async () => { for (let n = 0; n < 20; n++) await w.as('rui', 'soundRoom', { id: r.id, sound: 'sino' }); })()).rejects.toThrow();
  });
  it('reage-se com um emoji qualquer, um de cada vez, mas nunca com texto', async () => {
    const w = await house(), chat = (await w.as('lia', 'getChannels', { group: w.g }))[0]!.id, { id } = await w.as('lia', 'sendMessage', { chat, text: 'olá' }) as { id: string }, now = async () => (await w.as('lia', 'getMessages', { chat })).items[0]!.reactions;
    for (const k of ['🐓', '👩‍🌾', '🇵🇹', '👍🏽', '❤️']) { await w.as('rui', 'reactMessage', { id, kind: k }); expect(await now()).toEqual([{ kind: k, n: 1, mine: false }]); }
    await w.as('rui', 'reactMessage', { id, kind: 'riso' }); expect(await now()).toEqual([{ kind: 'riso', n: 1, mine: false }]);
    for (const k of ['olá', '🐓🐓', '<b>', '', '1', '🐓a']) await expect(w.as('rui', 'reactMessage', { id, kind: k })).rejects.toThrow(); expect(EMOJI.test('🐓'.repeat(3))).toBe(false);
  });
});
