import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from './server';

beforeEach(async () => {
  vi.useRealTimers();
  localStorage.clear();
  api.setLatency(0);
  await api.reset();
  await api.signUp({ name: 'Joana Teste', handle: 'joana.t', tone: 1 });
});
const post = (text = 'Olá', more = {}) => api.createPost({ text, audience: 'publico', ...more });

describe('entrada', () => {
  it('recusa nomes curtos, utilizadores inválidos e repetidos', async () => {
    await api.reset();
    expect(await api.getMe()).toBeNull();
    await expect(api.signUp({ name: 'J', handle: 'joana', tone: 0 })).rejects.toThrow('nome');
    await expect(api.signUp({ name: 'Joana', handle: 'joão!', tone: 0 })).rejects.toThrow('3 a 20');
    await expect(api.signUp({ name: 'Inês', handle: 'ines', tone: 0 })).rejects.toThrow('já está em uso');
  });
  it('reconhece quem entrou e apaga tudo ao sair', async () => {
    expect(await api.getMe()).toMatchObject({ id: 'joana.t', name: 'Joana Teste', friendship: 'eu' });
    const { id } = await post();
    await api.reset();
    expect(await api.getMe()).toBeNull();
    await expect(api.getPost(id)).rejects.toThrow();
  });
});

describe('publicações', () => {
  it('põe a publicação nova no topo e recusa vazias', async () => {
    const { id } = await post('Primeira');
    expect((await api.getFeed('tudo')).items[0]).toMatchObject({ id, text: 'Primeira', likes: 0 });
    await expect(post('   ')).rejects.toThrow('Escreve');
  });
  it('percorre o feed por páginas sem repetir', async () => {
    const seen: string[] = [];
    let cursor: number | undefined = 0;
    while (cursor !== undefined) {
      const page: Awaited<ReturnType<typeof api.getFeed>> = await api.getFeed('tudo', cursor);
      seen.push(...page.items.map((p) => p.id));
      cursor = page.next;
    }
    expect(seen.length).toBeGreaterThan(6);
    expect(new Set(seen).size).toBe(seen.length);
  });
  it('conta um só gosto por pessoa', async () => {
    const [p] = (await api.getFeed('tudo')).items;
    const before = p!.likes;
    await api.setLike(p!.id, true);
    await api.setLike(p!.id, true);
    expect(await api.getPost(p!.id)).toMatchObject({ liked: true, likes: before + 1 });
    await api.setLike(p!.id, false);
    expect(await api.getPost(p!.id)).toMatchObject({ liked: false, likes: before });
  });
  it('deixa mudar o voto, sem votar duas vezes', async () => {
    const { id } = await post('Quando?', { options: ['Sábado', 'Domingo', ' '] });
    await api.vote(id, 'o0');
    await api.vote(id, 'o1');
    expect((await api.getPost(id)).poll).toMatchObject({ mine: 'o1', options: [{ votes: 0 }, { votes: 1 }] });
    await expect(post('Só uma', { options: ['Sim', ''] })).rejects.toThrow('duas opções');
  });
  it('junta comentários e recusa vazios', async () => {
    const { id } = await post();
    await api.addComment(id, ' Boa! ');
    expect((await api.getPost(id)).comments).toMatchObject([{ text: 'Boa!', author: { id: 'joana.t' } }]);
    await expect(api.addComment(id, ' ')).rejects.toThrow();
  });
  it('só deixa apagar o que é meu', async () => {
    const other = (await api.getFeed('tudo')).items.find((p) => p.author.friendship !== 'eu')!;
    await expect(api.deletePost(other.id)).rejects.toThrow();
    const { id } = await post();
    await api.deletePost(id);
    await expect(api.getPost(id)).rejects.toThrow();
  });
  it('mostra nos guardados o que guardei', async () => {
    const [p] = (await api.getFeed('tudo')).items;
    await api.setSaved(p!.id, true);
    expect((await api.getPostsBy({ saved: true })).map((x) => x.id)).toContain(p!.id);
  });
});

describe('mensagens', () => {
  it('passa de enviada a lida e recebe resposta', async () => {
    vi.useFakeTimers();
    api.setLatency(1);
    const sending = api.sendMessage('yara', { text: 'Olá!' });
    await vi.advanceTimersByTimeAsync(2);
    const { id } = await sending;
    const read = async () => { const p = api.getChat('yara'); await vi.advanceTimersByTimeAsync(2); return p; };
    expect((await read()).messages.at(-1)).toMatchObject({ id, mine: true, status: 'enviada' });
    await vi.advanceTimersByTimeAsync(20_000);
    const { messages } = await read();
    expect(messages.find((m) => m.id === id)?.status).toBe('lida');
    expect(messages.at(-1)).toMatchObject({ mine: false, from: { id: 'yara' } });
  });
  it('abre conversa com quem ainda não falou comigo e recusa vazias', async () => {
    await api.sendMessage('sofia', { text: 'Boa tarde' });
    expect((await api.getChats())[0]).toMatchObject({ id: 'sofia', last: { text: 'Boa tarde' } });
    await expect(api.sendMessage('sofia', { text: ' ' })).rejects.toThrow('vazia');
  });
  it('limpa as mensagens por ler', async () => {
    expect((await api.getChat('ines')).chat.unread).toBe(2);
    await api.markChatRead('ines');
    expect((await api.getChat('ines')).chat.unread).toBe(0);
  });
});

describe('pessoas e grupos', () => {
  it('aceita um pedido de amizade', async () => {
    await api.setFriendship('leonor', true);
    expect((await api.getPerson('leonor')).friendship).toBe('amigo');
  });
  it('entra e sai de um grupo, com a contagem certa', async () => {
    const group = (await api.getGroups()).find((g) => !g.joined)!, now = async () => (await api.getGroups()).find((g) => g.id === group.id);
    await api.setMembership(group.id, true);
    expect(await now()).toMatchObject({ joined: true, members: group.members + 1 });
    await api.setMembership(group.id, false);
    expect(await now()).toMatchObject({ joined: false, members: group.members });
  });
  it('pesquisa sem ligar a acentos nem a maiúsculas', async () => {
    expect((await api.search('INES')).people.map((p) => p.id)).toContain('ines');
    expect(await api.search('zzzz')).toEqual({ people: [], groups: [], posts: [] });
  });
});
