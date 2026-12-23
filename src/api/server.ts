// Servidor simulado: guarda tudo neste navegador. A interface só fala com estas funções
// assíncronas, por isso trocar por uma API real é reescrever este ficheiro e mais nada.
import { fold } from '../lib/util';
import { FIRST_COMMENTS, REPLIES, seed, type DB, type RawChat, type RawMessage, type RawPost } from './seed';
import type {
  Chat, Comment, FeedScope, Group, Message, NewPost, Notice, Page, Person, Post, ProfileInput, Reel, SearchResult,
} from './types';

const KEY = 'largo:dados:v1';
const PAGE = 6;
const ME = 'eu'; // autor "eu" nas conversas e publicações da pessoa com sessão iniciada

// ---- Armazenamento -----------------------------------------------------
function load(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as DB;
  } catch { /* sem armazenamento ou dados estragados: recomeça */ }
  return seed(Date.now());
}
let db = load();

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    throw new Error('Não há mais espaço neste navegador. Tenta sem fotografia.');
  }
}
/** Aplica uma alteração e guarda. Se não couber, volta atrás. */
function commit<T>(change: () => T): T {
  const before = JSON.stringify(db);
  try {
    const out = change();
    save();
    return out;
  } catch (e) {
    db = JSON.parse(before) as DB;
    throw e;
  }
}

// ---- Eventos em tempo real ----------------------------------------------
export type Topic = 'chats' | 'posts' | 'notices' | 'all';
const listeners = new Set<(t: Topic) => void>();
const emit = (t: Topic) => listeners.forEach((l) => l(t));
export const onEvent = (l: (t: Topic) => void) => { listeners.add(l); return () => void listeners.delete(l); };
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => { if (e.key === KEY) { db = load(); emit('all'); } });
}

const typing = new Map<string, string>();
let latency = 160;
export const setLatency = (ms: number) => { latency = ms; };
const wait = () => new Promise<void>((r) => setTimeout(r, latency));
/** Atividade simulada das outras pessoas (desligada quando a latência é 0, nos testes). Se não couber no armazenamento, simplesmente não acontece. */
const later = (ms: number, fn: () => void) =>
  void (latency && setTimeout(() => { try { fn(); } catch { /* sem espaço ou já apagado */ } }, ms));
const newId = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]!;
const missing = (what: string): never => { throw new Error(`${what} não existe ou foi apagado.`); };

// ---- Vistas ---------------------------------------------------------------
function person(id: string): Person {
  const isMe = id === ME || id === db.me;
  const p = db.people[isMe ? db.me ?? '' : id] ?? missing('Este perfil');
  const { seen, ...rest } = p;
  return { ...rest, online: isMe || p.online, lastSeen: seen, friendship: isMe ? 'eu' : db.friends[p.id] ?? 'nenhum' };
}
const comment = (c: RawPost['comments'][number]): Comment => ({ ...c, author: person(c.author), liked: !!c.liked });
function view(p: RawPost): Post {
  const g = p.group ? db.groups[p.group] : undefined;
  return {
    ...p, author: person(p.author), group: g && { id: g.id, name: g.name },
    liked: !!p.liked, saved: !!p.saved, comments: p.comments.map(comment),
  };
}
const message = (m: RawMessage): Message => ({ ...m, from: person(m.from), mine: m.from === ME, liked: !!m.liked });
function chatView(ch: RawChat): Chat {
  const people = ch.people.map(person), last = ch.messages.at(-1), who = typing.get(ch.id);
  return { id: ch.id, name: ch.name ?? people[0]!.name, people, isGroup: !!ch.name, unread: ch.unread, last: last && message(last), typing: who ? person(who) : undefined };
}
const byDate = <T extends { at: number }>(a: T, b: T) => b.at - a.at;
const rawPost = (id: string) => db.posts.find((p) => p.id === id) ?? missing('Esta publicação');
const visible = (p: RawPost) => p.audience === 'publico' || p.author === ME || db.friends[p.author] === 'amigo';

// ---- Sessão ---------------------------------------------------------------
export const HANDLE = /^[a-z0-9_.]{3,20}$/;
export async function getMe(): Promise<Person | null> { return db.me ? person(db.me) : null; }

export async function signUp(input: { name: string; handle: string; tone: number }): Promise<Person> {
  await wait();
  const name = input.name.trim(), handle = input.handle.trim().toLowerCase();
  if (name.length < 2) throw new Error('Escreve o teu nome.');
  if (!HANDLE.test(handle)) throw new Error('O nome de utilizador tem de 3 a 20 letras sem acentos, números, ponto ou _.');
  if (db.people[handle] || handle === ME) throw new Error(`@${handle} já está em uso. Escolhe outro.`);
  commit(() => {
    db.people[handle] = { id: handle, name, bio: '', tone: input.tone, online: true, seen: Date.now() };
    db.me = handle;
  });
  return person(ME);
}
export async function updateProfile(input: ProfileInput): Promise<Person> {
  await wait();
  if (input.name.trim().length < 2) throw new Error('Escreve o teu nome.');
  commit(() => { Object.assign(db.people[db.me!]!, input, { name: input.name.trim(), bio: input.bio.trim() }); });
  return person(ME);
}
/** Apaga a conta de demonstração e repõe os exemplos. */
export async function reset(): Promise<void> {
  typing.clear();
  db = seed(Date.now());
  save();
}

// ---- Publicações ------------------------------------------------------------
export async function getFeed(scope: FeedScope, cursor = 0): Promise<Page<Post>> {
  await wait();
  const all = db.posts.filter(visible).filter((p) => {
    if (scope === 'amigos') return !p.group && (p.author === ME || db.friends[p.author] === 'amigo');
    if (scope === 'grupos') return !!p.group && db.groups[p.group]?.joined;
    return !p.group || db.groups[p.group]?.joined;
  }).sort(byDate);
  return { items: all.slice(cursor, cursor + PAGE).map(view), next: cursor + PAGE < all.length ? cursor + PAGE : undefined };
}
export async function getPost(id: string): Promise<Post> { await wait(); return view(rawPost(id)); }
export async function getPostsBy(filter: { author?: string; group?: string; saved?: boolean }): Promise<Post[]> {
  await wait();
  const author = filter.author === db.me ? ME : filter.author;
  return db.posts.filter(visible).filter((p) =>
    (!author || p.author === author) && (!filter.group || p.group === filter.group) && (!filter.saved || p.saved)).sort(byDate).map(view);
}
export async function createPost(input: NewPost): Promise<Post> {
  await wait();
  const options = (input.options ?? []).map((o) => o.trim()).filter(Boolean);
  if (!input.text.trim() && !input.photo) throw new Error('Escreve alguma coisa ou junta uma fotografia.');
  if (input.options && options.length < 2) throw new Error('A sondagem precisa de pelo menos duas opções.');
  const raw: RawPost = {
    id: newId('p'), author: ME, at: Date.now(), text: input.text.trim(), audience: input.audience, likes: 0, comments: [],
    ...(input.photo && { photo: input.photo }), ...(input.groupId && { group: input.groupId }),
    ...(options.length && { poll: { options: options.map((label, i) => ({ id: `o${i}`, label, votes: 0 })) } }),
  };
  commit(() => db.posts.push(raw));
  later(5000, () => react(raw.id));
  return view(raw);
}
/** Alguém da demonstração reage à publicação que acabaste de fazer. */
function react(postId: string) {
  const p = db.posts.find((x) => x.id === postId);
  const friends = Object.keys(db.friends).filter((f) => db.friends[f] === 'amigo');
  if (!p || !friends.length) return;
  const who = pick(friends), text = pick(FIRST_COMMENTS), href = `/publicacao/${postId}`;
  commit(() => {
    p.likes += 1;
    p.comments.push({ id: newId('c'), author: who, text, at: Date.now(), likes: 0 });
    db.notices.push({ id: newId('n'), kind: 'comentario', who, text: `comentou a tua publicação: “${text}”`, at: Date.now(), read: false, href });
  });
  emit('posts');
  emit('notices');
}
export async function deletePost(id: string): Promise<void> {
  await wait();
  if (rawPost(id).author !== ME) throw new Error('Só podes apagar o que publicaste.');
  commit(() => {
    db.posts = db.posts.filter((p) => p.id !== id);
    db.notices = db.notices.filter((n) => n.href !== `/publicacao/${id}`);
  });
}
export async function setLike(id: string, on: boolean): Promise<void> {
  await wait();
  const p = rawPost(id);
  if (!!p.liked !== on) commit(() => { p.liked = on; p.likes += on ? 1 : -1; });
}
export async function setSaved(id: string, on: boolean): Promise<void> { await wait(); commit(() => { rawPost(id).saved = on; }); }
export async function vote(id: string, option: string): Promise<void> {
  await wait();
  const poll = rawPost(id).poll ?? missing('Esta sondagem');
  commit(() => {
    if (poll.mine) poll.options.find((o) => o.id === poll.mine)!.votes--;
    (poll.options.find((o) => o.id === option) ?? missing('Esta opção')).votes++;
    poll.mine = option;
  });
}
export async function addComment(id: string, text: string): Promise<Comment> {
  await wait();
  if (!text.trim()) throw new Error('O comentário está vazio.');
  const c = { id: newId('c'), author: ME, text: text.trim(), at: Date.now(), likes: 0 };
  commit(() => rawPost(id).comments.push(c));
  return comment(c);
}
export async function setCommentLike(postId: string, commentId: string, on: boolean): Promise<void> {
  await wait();
  const c = rawPost(postId).comments.find((x) => x.id === commentId) ?? missing('Este comentário');
  if (!!c.liked !== on) commit(() => { c.liked = on; c.likes += on ? 1 : -1; });
}

// ---- Histórias (duram 24 horas) -----------------------------------------------
const DAY = 864e5;
export async function getReels(): Promise<Reel[]> {
  await wait();
  // Os exemplos não expiram, para a demonstração não ficar vazia no dia seguinte.
  const alive = db.stories.filter((s) => s.author !== ME || Date.now() - s.at < DAY);
  const ids = [...new Set(alive.map((s) => s.author))];
  return ids.map((id) => {
    const stories = alive.filter((s) => s.author === id).sort((a, b) => a.at - b.at)
      .map((s) => ({ id: s.id, text: s.text, tone: s.tone, at: s.at, seen: !!s.seen || id === ME }));
    return { author: person(id), stories, seen: stories.every((s) => s.seen) };
  }).sort((a, b) => Number(b.author.friendship === 'eu') - Number(a.author.friendship === 'eu')
    || Number(a.seen) - Number(b.seen) || b.stories.at(-1)!.at - a.stories.at(-1)!.at);
}
export async function createStory(text: string, tone: number): Promise<void> {
  await wait();
  if (!text.trim()) throw new Error('Escreve o texto da história.');
  commit(() => db.stories.push({ id: newId('s'), author: ME, text: text.trim(), tone, at: Date.now() }));
}
export async function markStorySeen(id: string): Promise<void> {
  const s = db.stories.find((x) => x.id === id);
  if (s && !s.seen) commit(() => { s.seen = true; });
}

// ---- Pessoas e grupos -----------------------------------------------------------
export async function getPerson(id: string): Promise<Person> { await wait(); return person(id); }
export async function getPeople(): Promise<Person[]> {
  await wait();
  return Object.keys(db.people).filter((id) => id !== db.me).map(person);
}
/** Pedir amizade, aceitar um pedido ou desfazer, conforme o estado atual. */
export async function setFriendship(id: string, on: boolean): Promise<void> {
  await wait();
  person(id);
  commit(() => {
    if (!on) { delete db.friends[id]; return; }
    db.friends[id] = db.friends[id] === 'recebido' || db.friends[id] === 'amigo' ? 'amigo' : 'enviado';
  });
  if (on && db.friends[id] === 'enviado') {
    later(6000, () => {
      if (db.friends[id] !== 'enviado') return;
      commit(() => {
        db.friends[id] = 'amigo';
        db.notices.push({ id: newId('n'), kind: 'aceite', who: id, text: 'aceitou o teu pedido de amizade', at: Date.now(), read: false, href: `/perfil/${id}` });
      });
      emit('all');
    });
  }
}
export async function getGroups(): Promise<Group[]> { await wait(); return Object.values(db.groups).map((g) => ({ ...g })); }
export async function setMembership(id: string, on: boolean): Promise<void> {
  await wait();
  const g = db.groups[id] ?? missing('Este grupo');
  if (g.joined !== on) commit(() => { g.joined = on; g.members += on ? 1 : -1; });
}

// ---- Mensagens ---------------------------------------------------------------------
const rawChat = (id: string) => db.chats.find((c) => c.id === id);
export async function getChats(): Promise<Chat[]> {
  await wait();
  return db.chats.filter((c) => c.messages.length).map(chatView).sort((a, b) => (b.last?.at ?? 0) - (a.last?.at ?? 0));
}
export async function getChat(id: string): Promise<{ chat: Chat; messages: Message[] }> {
  await wait();
  const c = rawChat(id) ?? { id, people: [person(id).id], messages: [], unread: 0 };
  return { chat: chatView(c), messages: c.messages.map(message) };
}
export async function markChatRead(id: string): Promise<void> {
  const c = rawChat(id);
  if (c?.unread) commit(() => { c.unread = 0; });
}
export async function sendMessage(id: string, input: { text: string; photo?: string }): Promise<Message> {
  await wait();
  if (!input.text.trim() && !input.photo) throw new Error('A mensagem está vazia.');
  const raw: RawMessage = { id: newId('m'), from: ME, text: input.text.trim(), at: Date.now(), status: 'enviada', ...(input.photo && { photo: input.photo }) };
  const c = commit(() => {
    let chat = rawChat(id);
    if (!chat) db.chats.push(chat = { id, people: [person(id).id], messages: [], unread: 0 });
    chat.messages.push(raw);
    return chat;
  });
  answer(c.id, raw.id);
  return message(raw);
}
/** Entrega, leitura e resposta simuladas, com os tempos de uma conversa normal. */
function answer(chatId: string, messageId: string) {
  const step = (ms: number, topic: Topic, fn: (c: RawChat) => void) =>
    later(ms, () => { const c = rawChat(chatId); if (c) { commit(() => fn(c)); emit(topic); } });
  const status = (s: Message['status']) => (c: RawChat) => { const m = c.messages.find((x) => x.id === messageId); if (m) m.status = s; };
  const who = pick(rawChat(chatId)!.people);
  step(600, 'chats', status('entregue'));
  step(1500, 'chats', status('lida'));
  step(2100, 'chats', () => void typing.set(chatId, who));
  step(4300, 'chats', (c) => {
    typing.delete(chatId);
    c.messages.push({ id: newId('m'), from: who, text: pick(REPLIES), at: Date.now(), status: 'lida' });
    c.unread += 1;
  });
}
export async function setMessageLike(chatId: string, id: string, on: boolean): Promise<void> {
  await wait();
  const m = rawChat(chatId)?.messages.find((x) => x.id === id) ?? missing('Esta mensagem');
  commit(() => { m.liked = on; });
}

// ---- Notificações e pesquisa ------------------------------------------------------------
export async function getNotices(): Promise<Notice[]> {
  await wait();
  return db.notices.map((n) => ({ ...n, who: person(n.who) })).sort(byDate);
}
export async function markNoticesRead(): Promise<void> { commit(() => db.notices.forEach((n) => { n.read = true; })); }

export async function search(q: string): Promise<SearchResult> {
  await wait();
  const f = fold(q.trim());
  if (!f) return { people: [], groups: [], posts: [] };
  const has = (...t: (string | undefined)[]) => t.some((x) => x && fold(x).includes(f));
  return {
    people: Object.values(db.people).filter((p) => p.id !== db.me && has(p.name, p.id, p.work, p.city)).map((p) => person(p.id)),
    groups: Object.values(db.groups).filter((g) => has(g.name, g.about)).map((g) => ({ ...g })),
    posts: db.posts.filter(visible).filter((p) => has(p.text)).sort(byDate).map(view),
  };
}
