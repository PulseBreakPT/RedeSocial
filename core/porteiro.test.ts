import { beforeEach, describe, expect, it } from 'vitest';
import type { Env } from './ctx';
import { call } from './motor';
import { createDb } from './store';
import { DEFAULTS } from './ctx';

let db = createDb(() => {}), score: number | undefined, looks = 0;
const env: Env = { online: () => false, emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: () => {}, nudez: async () => { looks++; return score; } };
const as = (me: string, name: string, input: unknown) => call({ db, env, me, now: Date.now() }, name, input) as Promise<never>;
const post = (more = {}) => ({ text: 'Olá', audience: 'publico', media: [], ...more }), photo = [{ id: 'm1', kind: 'foto' }];
const person = (id: string, role = 'pessoa') => db.users.put({ id, handle: id, name: id, tone: 0, bio: '', birth: '1990-01-01', at: 1, role, status: 'ativa', settings: { ...DEFAULTS }, pinned: [] } as never);
beforeEach(() => { db = createDb(() => {}); score = 5; looks = 0; person('ana'); person('eva', 'admin'); for (const id of ['m1', 'm2', 'm3']) db.media.put({ id, owner: 'ana', kind: 'foto', mime: 'image/jpeg', name: 'f', size: 1, at: Date.now() }); });
const cases = () => db.reports.all().map((r) => [r.what, r.target, r.reason, r.note]);

describe('o que não chega a ser publicado', () => {
  it('troca a palavra na publicação, na sondagem e no comentário', async () => {
    const { id } = await as('ana', 'publish', post({ text: 'Que caralho de frio', poll: { options: ['Foda-se', 'Está bom'] } })) as { id: string }, p = db.posts.get(id)!;
    expect(p.text).toBe('Que pudim de frio'); expect(p.poll!.options.map((o) => o.label)).toEqual(['Pudim', 'Está bom']);
    await as('ana', 'comment', { post: id, text: 'puta de chuva' }); expect(db.comments.all()[0]!.text).toBe('pudim de chuva');
  });
  it('a equipa continua a ler o que foi mesmo escrito, quando há um perigo', async () => { const { id } = await as('ana', 'publish', post({ text: 'Troco nudes hoje' })) as { id: string }; expect(db.posts.get(id)!.text).toBe('Troco pudim hoje'); expect(db.reports.all()[0]).toMatchObject({ reason: 'nudez', proof: 'Troco nudes hoje' }); });
  it('troca no perfil e recusa nomes de utilizador e ligações', async () => {
    await as('ana', 'updateProfile', { bio: 'Adoro porno', hooks: [{ q: 'Gosto de', a: 'nudes' }] }); expect(db.users.get('ana')).toMatchObject({ bio: 'Adoro pudim', hooks: [{ a: 'pudim' }] });
    await expect(as('ana', 'updateProfile', { handle: 'rei.do.porno' })).rejects.toMatchObject({ code: 'invalido' });
    await expect(as('ana', 'publish', post({ text: 'vê pornhub.com/x' }))).rejects.toMatchObject({ code: 'proibido' });
    await expect(as('ana', 'updateProfile', { links: [{ label: 'eu', url: 'https://onlyfans.com/eu' }] })).rejects.toMatchObject({ code: 'proibido' });
  });
  it('não mexe nas palavras escondidas de cada pessoa', async () => { await as('ana', 'updateSettings', { palavras: ['puta'] }); expect(db.users.get('ana')!.settings.palavras).toEqual(['puta']); });
  it('recusa a imagem com nudez e, à terceira, chama a equipa', async () => {
    score = 97; await expect(as('ana', 'publish', post({ media: photo }))).rejects.toMatchObject({ code: 'proibido' }); expect(db.posts.all()).toHaveLength(0); expect(cases()).toEqual([]);
    for (const id of ['m2', 'm3']) await expect(as('ana', 'updateProfile', { photo: id })).rejects.toMatchObject({ code: 'proibido' });
    expect(db.users.get('ana')!.photo).toBeUndefined(); expect(cases()).toEqual([['pessoa', 'ana', 'nudez', 'Tentou publicar várias imagens com nudez no mesmo dia']]);
    await expect(as('ana', 'publish', post({ media: photo }))).rejects.toMatchObject({ code: 'proibido' }); expect(looks).toBe(3);
  });
  it('na dúvida tapa, e só a equipa destapa', async () => {
    score = 60; const { id } = await as('ana', 'publish', post({ media: photo })) as { id: string }; expect(db.posts.get(id)!.sensitive).toBe(true); expect(cases()).toEqual([['publicacao', id, 'nudez', 'Pode ter nudez ou conteúdo sexual']]);
    await expect(as('ana', 'editPost', { id, sensitive: false })).rejects.toMatchObject({ code: 'proibido' });
    const r = db.reports.all()[0]!.id; await as('eva', 'setCase', { id: r, take: true }); await as('eva', 'decide', { id: r, do: 'nada', why: 'É uma fotografia de praia.' }); expect(db.posts.get(id)!.sensitive).toBeFalsy();
  });
  it('se não conseguir ver, publica e pede a uma pessoa que veja', async () => { score = undefined; const { id } = await as('ana', 'publish', post({ media: photo })) as { id: string }; expect(db.posts.get(id)!.sensitive).toBeFalsy(); expect(cases()[0]).toEqual(['publicacao', id, 'nudez', 'Não conseguimos verificar a imagem ou o vídeo']); });
  it('não olha para ficheiros de outra pessoa nem para as conversas', async () => {
    db.media.put({ id: 'dela', owner: 'eva', kind: 'foto', mime: 'image/jpeg', name: 'f', size: 1, at: 1 }); await expect(as('ana', 'publish', post({ media: [{ id: 'dela', kind: 'foto' }] }))).rejects.toThrow(); expect(looks).toBe(0);
    db.chats.put({ id: 'c', kind: 'conversa', tone: 0, owner: 'ana', admins: [], at: 1, last: 1, pinned: [], vanish: 0, name: 'x' } as never); for (const u of ['ana', 'eva']) db.chatMembers.put({ id: `c:${u}`, chat: 'c', user: u, state: 'ativa', at: 1, read: 0 } as never);
    await as('ana', 'sendMessage', { chat: 'c', text: 'que caralho', media: photo }); expect(db.messages.all().at(-1)!.text).toBe('que caralho'); expect(looks).toBe(0);
  });
});
