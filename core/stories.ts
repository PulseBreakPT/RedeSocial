import { LAST_STORY_TONE } from './storyBackgrounds';
import { sharedMediaName } from './mediaName';
import { showsBirthday } from './birthdays';
import { allows, as, ban, changed, edgeId, friendIds, has, limit, muted, need, notify, own, person, read, seesStory, write, type Ctx } from './ctx';
import { sawToo } from './lacos';
import { bool, color, Fault, id, int, list, none, num, obj, one, opt, text, url, type Infer } from './schema';
import { clip, DAY, day, HOUR, mentions, newId } from './text';
import { PENS, REACTIONS, STICKERS, WORD_STYLES } from './types';
import type * as T from './types';

export const mediaShape = {
  /** Doze cores, três filas de quatro: o que se vê desfocado enquanto a fotografia não chega. */ tom: opt((v: unknown, n: string): string => { if (typeof v === 'string' && /^[0-9a-f]{72}$/.test(v)) return v; throw new Fault(`${n}: inválido.`); }),
  id, kind: one('foto', 'video', 'audio', 'ficheiro'), alt: opt(text(500)), filter: opt(text(200)), from: opt(num(0, 36000)), to: opt(num(0, 36000)),
  captions: opt(list(obj({ at: num(0, 36000), to: num(0, 36000), text: text(200) }), 400)), tags: opt(list(obj({ user: id, x: num(0, 1), y: num(0, 1) }), 20)), cover: opt(num(0, 36000)),
};
export const mediaIn = obj(mediaShape);
/** Junta o que a pessoa escolheu ao que o servidor sabe do ficheiro (tipo, tamanho, medidas). */
export function withoutMediaTags(m:T.MediaUse):T.MediaUse {const {tags:_tags,people:_people,...rest}=m as T.MediaUse & {people?:unknown};return {...rest,name:sharedMediaName(m.kind,m.name)};}
export function useMedia(x: Ctx, m: Infer<typeof mediaShape>, postTags=false): T.MediaUse {
  own(x, [m.id]); const f = x.db.media.get(m.id)!;
  const { id: mid, kind: _k, tags, ...edit } = m;
  return { ...edit, ...(postTags&&f.kind==='foto'&&tags?.length&&{tags}), id: mid, kind: f.kind, name: sharedMediaName(f.kind,f.name,f.mime), size: f.size, ...(f.w && { w: f.w }), ...(f.h && { h: f.h }), ...(f.dur && { dur: f.dur }) } as T.MediaUse;
}
const mine = (x: Ctx, sid: string) => { const s = need(x.db.stories.get(sid), 'Esta história já não existe.'); if (s.author !== x.me) ban('Esta história não é tua.'); return s; };
const seen = (x: Ctx, s: T.StoryRow) => { const s2 = need(x.db.stories.get(s.id)); if (s2.removed || (s2.once && s2.until <= x.now) || !seesStory(x, s2)) ban('Não encontrámos esta história.'); return s2; };

const gif = obj({ lines: list(text(40, 1), 4, 1), tone: int(0, 5), style: one(...WORD_STYLES) }), place = num(-1, 2), EDIT = 15 * 6e4;
const STORY = {
  text: text(280), tone: int(0, LAST_STORY_TONE), media: opt(mediaIn), music: opt(text(30)), audience: one('publico', 'amigos', 'proximos', 'grupo'), /** O grupo, quando é só para ele. */ chat: opt(id), once: opt(bool), ai: opt(bool), but: opt(list(id, 100)), /** Segundos no ecrã. Sem isto, conta-se pelo que há para ler. */ secs: opt(int(3, 20)),
  frame: opt(obj({ x: place, y: place, size: num(0.1, 10), turn: num(-360, 360), flip: opt(bool) })), back: opt(list(color, 2, 2)), ink: opt(list(obj({ pen: one(...PENS), color, w: num(1, 400), p: list(int(-2000, 4000), 1200) }), 150)),
  stickers: list(obj({
    id: opt(id), kind: one(...STICKERS), text: text(280), options: opt(list(text(30, 1), 4, 2)), at: opt(int(0, 9e15)), url: opt(url), y: place, x: opt(place), size: opt(num(0.1, 12)), turn: opt(num(-360, 360)), skin: opt(int(0, 12)), right: opt(int(0, 3)), emoji: opt(text(16, 1)), note: opt(text(120)), gif: opt(gif), media: opt(mediaIn), chain: opt(id),
    font: opt(int(0, 12)), color: opt(color), back: opt(int(0, 3)), align: opt(one('esquerda', 'centro', 'direita')), move: opt(int(0, 6)),
  }), 24),
};
type NewStory = Infer<typeof STORY>;
/** Um grupo com quem se pode partilhar uma história: conversa de grupo aberta, onde estou e escrevo. */
function shareable(x: Ctx, cid: string | undefined) {
  const c = cid ? x.db.chats.get(cid) : undefined; if (!c || c.kind !== 'conversa' || c.group || c.secret || c.closed || (c.expires ?? Infinity) <= x.now || x.db.events.by('chat', c.id).length) return false;
  return x.db.chatMembers.get(`${c.id}:${x.me}`)?.state === 'ativa' && (!c.can?.soEquipa || c.owner === x.me || c.admins.includes(x.me));
}
/** O que uma história tem de ter, seja nova ou editada. */
function compose(x: Ctx, i: NewStory, old?: T.StoryRow): Pick<T.StoryRow, 'text' | 'tone' | 'stickers' | 'audience' | 'chat' | 'media' | 'music' | 'frame' | 'back' | 'ink' | 'once' | 'ai' | 'but' | 'secs'> {
  if (!i.text && !i.media && !i.stickers.length && !i.ink?.length) throw new Fault('A história ainda está vazia. Escreve qualquer coisa ou escolhe uma fotografia ou um vídeo.');
  if ((i.ink ?? []).reduce((n, k) => n + k.p.length, 0) > 40_000) throw new Fault('O desenho já não leva mais traços. Apaga alguns e tenta outra vez.');
  if (i.stickers.filter((k) => k.kind === 'junta').length > 1) throw new Fault('Só cabe um «Junta o teu» em cada história.');
  if (i.audience === 'grupo' && !shareable(x, i.chat)) ban('Escolhe um grupo teu onde possas escrever.');
  const stickers = i.stickers.map(({ id: kid, media, chain, ...k }): T.Sticker => {
    if ((k.kind === 'sondagem' || k.kind === 'quiz') && !k.options) throw new Fault('Dá pelo menos duas opções à sondagem.');
    if (k.kind === 'quiz' && (k.right === undefined || k.right >= k.options!.length || new Set(k.options).size < k.options!.length)) throw new Fault('Diz-nos qual é a resposta certa e não repitas opções.');
    if (k.kind === 'link' && !k.url) throw new Fault('Falta dizeres o endereço da ligação.'); if (k.kind === 'contagem' && !k.at) throw new Fault('Falta dizeres para que dia é a contagem.'); if (k.kind === 'contagem' && k.at! <= x.now && old?.stickers.find((o) => o.id === kid)?.at !== k.at) throw new Fault('Esse dia já lá vai. Escolhe um que ainda esteja para vir.'); if (k.kind === 'gif' && !k.gif) throw new Fault('Falta escolheres o GIF.'); if (k.kind === 'foto' && media?.kind !== 'foto') throw new Fault('Falta escolheres a fotografia.');
    // Mudar as opções apaga os votos, porque já não respondem à mesma pergunta.
    const was = old?.stickers.find((o) => o.id === kid), same = was?.kind === k.kind && was.right === k.right && was.options?.join('\n') === k.options?.join('\n'), fresh = same ? kid! : newId('k');
    const root = k.kind === 'junta' ? (chain && (chain === was?.chain || x.db.stories.by('chain', chain).some((o) => seesStory(x, o))) ? chain : fresh) : undefined;
    return { ...k, id: fresh, ...(media && k.kind === 'foto' && { media: useMedia(x, media) }), ...(root && { chain: root }) } as T.Sticker;
  });
  return { text: i.text, tone: i.tone, audience: i.audience, ...(i.audience === 'grupo' && { chat: i.chat! }), stickers, ...(i.media && { media: useMedia(x, i.media), ...(i.frame && { frame: i.frame as T.Frame }), ...(i.back && { back: i.back }) }), ...(i.ink?.length && { ink: i.ink }), ...(i.music && { music: i.music }), ...(i.once && { once: true }), ...(i.secs && { secs: i.secs }), ...(i.ai && { ai: true }), ...(i.but?.length && { but: [...new Set(i.but)].filter((u) => u !== x.me && x.db.users.has(u)) }) };
}
const files = (s: Pick<T.StoryRow, 'media' | 'stickers'>) => [s.media?.id, ...s.stickers.map((k) => k.media?.id)].filter((k) => k !== undefined);
const drop = (x: Ctx, ids: string[]) => { if (!ids.length) return; ids.forEach((k) => x.db.media.del(k)); x.env.dropMedia(ids); };
/** Avisa quem foi mencionado e quem começou a corrente a que esta se junta. */
function tell(x: Ctx, s: T.StoryRow, told = new Set<string>()) {
  for (const h of new Set(s.stickers.flatMap((k) => (k.kind === 'mencao' ? [k.text.replace(/^@/, '').toLowerCase()] : k.kind === 'texto' ? mentions(k.text) : [])))) { const u = x.db.users.by('handle', h)[0]; if (u && !told.has(u.id) && allows(x, u.id, u.settings.mencoes) && seesStory(as(x, u.id), s)) notify(x, u.id, 'mencao', { href: '/', key: s.id, name: 'numa história' }); }
  const join = s.stickers.find((k) => k.chain && k.chain !== k.id), root = join && x.db.stories.by('chain', join.chain!).sort((a, b) => a.at - b.at)[0]; if (join && root && root.author !== x.me && seesStory(as(x, root.author), s)) notify(x, root.author, 'juntou', { href: '/', key: join.chain!, name: clip(join.text, 40) });
}
/** Quem lê uma história à procura de sinais. Liga-se em `mod.ts`, que já depende deste ficheiro. */
export const reader: { story?: (x: Ctx, s: T.StoryRow) => void } = {};
const crowd = (x: Ctx, chat: string | undefined) => (chat ? x.db.chatMembers.by('chat', chat).filter((m) => m.state === 'ativa').map((m) => m.user) : []);
/** Quem tem de saber que a história mudou. Numa partilhada com um grupo, também a conversa muda. */
const stir = (x: Ctx, ...chat: (string | undefined)[]) => { changed(x, near(x), 'reels'); const all = [...new Set(chat)].flatMap((c) => crowd(x, c)); if (all.length) changed(x, all, 'reels', 'chats'); };
const near = (x: Ctx) => [x.me, ...friendIds(x, x.me), ...x.db.edges.by('to', `segue:${x.me}`).map((e) => e.from)];
/** Faz anos hoje, e deixa que eu o saiba. */
const feasts = (x: Ctx, who: string) => { const u = x.db.users.get(who); return who !== x.me && !!u && showsBirthday(x, u) && u.birth.slice(5, 10) === day(x.now).slice(5, 10); };
/** Cinco histórias ou mais em quinze dias, desde que nos conhecemos, e nenhuma aberta por mim. */
const passedBy = (x: Ctx, who: string) => { const since = Math.max(x.now - 15 * DAY, x.db.edges.get(edgeId('amigo', x.me, who))?.at ?? 0, x.db.edges.get(edgeId('segue', x.me, who))?.at ?? 0), old = x.db.stories.by('author', who).filter((s) => s.until <= x.now && s.at > since && !s.removed && seesStory(x, s)); return old.length >= 5 && !old.some((s) => x.db.storyViews.has(`${s.id}:${x.me}`)); };
const live = (x: Ctx, s: T.StoryRow) => s.until > x.now && !s.removed && seesStory(x, s);
/** O que cada resposta soma, quando já se pode saber. */
function tally(k: T.Sticker, all: T.StoryViewRow[]): Record<string, number> | undefined {
  const got = all.map((a) => a.answers[k.id]).filter((a) => a !== undefined);
  if (k.kind === 'sondagem' || k.kind === 'quiz') return Object.fromEntries((k.options ?? []).map((o) => [o, got.filter((a) => a === o).length]));
  if (k.kind === 'escala') return { n: got.length, media: got.length ? Math.round(got.reduce((n, a) => n + Number(a), 0) / got.length) : 0 };
  return k.kind === 'pergunta' || k.kind === 'contagem' ? { n: got.filter((a) => a !== 'nao').length } : undefined;
}

export function storyView(x: Ctx, s: T.StoryRow): T.Story {
  const v = x.db.storyViews.get(`${s.id}:${x.me}`), all = x.db.storyViews.by('story', s.id), own = s.author === x.me, /* Só próximos não se conta: dizia quem está nessa lista. Num grupo, quem lá está já se vê. */ shared = s.audience !== 'proximos' && !s.once, writer = x.db.users.get(s.author), pals = own || !shared ? undefined : sawToo(x, friendIds(x, x.me).filter((f) => x.db.storyViews.has(`${s.id}:${f}`)), s.author, s.audience === 'grupo' || (s.audience === 'publico' && !writer?.settings.privado));
  return {
    id: s.id, at: s.at, until: s.until, text: s.text, tone: s.tone, audience: s.audience, ...(s.chat && { chat: { id: s.chat, name: x.db.chats.get(s.chat)?.name ?? 'Grupo' } }), once: !!s.once, seen: own || !!v, ai: !!s.ai, ...(s.secs && { secs: s.secs }), ...(s.edited && { edited: true }), ...(s.media && { media: withoutMediaTags(s.media) }), ...(s.frame && { frame: s.frame }), ...(s.back && { back: s.back }), ...(s.ink && { ink: s.ink }), ...(s.music && { music: s.music }), ...(v?.reaction && { mine: v.reaction }), ...(pals && { pals }), ...(own && { views: all.length, ...(s.but?.length && { but: s.but.filter((u) => x.db.users.has(u)).map((u) => person(x, u)) }), ...(x.now - s.at < EDIT && { fresh: true }) }),
    stickers: s.stickers.map((k) => { const ans = v?.answers[k.id], open = own || (ans !== undefined && k.kind !== 'pergunta' && k.kind !== 'contagem'), sum = open && tally(k, all), { right, ...shown } = k, links = k.chain ? [...new Set(x.db.stories.by('chain', k.chain).filter((o) => live(x, o)).map((o) => o.author))] : [];
      return { ...shown, ...(shown.media&&{media:withoutMediaTags(shown.media)}), ...(open && right !== undefined && { right }), ...(ans !== undefined && { mine: ans }), ...(sum && { tally: sum }), ...(k.chain && { joined: links.length, faces: links.slice(-3).map((u) => person(x, u)) }) }; }),
  };
}

export const stories = {
  /** A faixa: tu, os amigos e quem segues. Com `who`, só as histórias dessa pessoa, que podem ser públicas sem haver amizade. */
  getReels: read('reels', obj({ who: opt(id), /** Só o que foi partilhado com este grupo. */ chat: opt(id) }), (x, i) => {
    const people = new Set(i.chat ? x.db.stories.by('chat', i.chat).map((s) => s.author) : i.who ? [i.who] : [x.me, ...friendIds(x, x.me), ...x.db.edges.by('from', `segue:${x.me}`).map((e) => e.to)]);
    const reels: T.Reel[] = [];
    for (const u of people) {
      if (u !== x.me && u !== i.who && !i.chat && muted(x, u)) continue;
      const list = x.db.stories.by('author', u).filter((s) => (!i.chat || s.chat === i.chat) && s.until > x.now && !s.removed && seesStory(x, s) && !(s.once && u !== x.me && x.db.storyViews.has(`${s.id}:${x.me}`))).sort((a, b) => a.at - b.at).map((s) => storyView(x, s));
      if (list.length) reels.push({ author: person(x, u), stories: list, seen: list.every((s) => s.seen), close: list.some((s) => s.audience === 'proximos') });
    }
    // A tua, quem faz anos, as que faltam ver (as dos mais chegados que estão quase a acabar, os favoritos, as outras, as que nunca abres) e por fim as já vistas.
    const place = new Map(reels.map((r) => { const u = r.author.id, dear = has(x, 'favorito', x.me, u) || has(x, 'proximo', x.me, u); return [u, [u !== x.me, !(!r.seen && feasts(x, u)), r.seen, !r.seen && !dear && passedBy(x, u), !(dear && r.stories.some((s) => !s.seen && s.until < x.now + 2 * HOUR)), !has(x, 'favorito', x.me, u)].map(Number)] as const; }));
    return reels.sort((a, b) => { const p = place.get(a.author.id)!, q = place.get(b.author.id)!, k = p.findIndex((n, j) => n !== q[j]); return k < 0 ? b.stories.at(-1)!.at - a.stories.at(-1)!.at : p[k]! - q[k]!; });
  }),
  /** Quem respondeu ao mesmo «Junta o teu», do mais recente para o mais antigo. */
  getChain: read('reels', obj({ chain: id }), (x, i) => {
    const by = new Map<string, T.StoryRow[]>(); for (const s of x.db.stories.by('chain', i.chain).filter((o) => live(x, o) && !(o.once && o.author !== x.me)).sort((a, b) => a.at - b.at)) by.set(s.author, [...by.get(s.author) ?? [], s]);
    return [...by].map(([u, list]): T.Reel => ({ author: person(x, u), stories: list.map((s) => storyView(x, s)), seen: false, close: false })).reverse();
  }),
  /** As correntes «Junta o teu» que estão a acontecer entre as pessoas de quem se veem histórias. */
  getChains: read('reels', none, (x) => {
    const by = new Map<string, { text: string; at: number; who: Set<string> }>();
    for (const s of x.db.stories.all()) if (live(x, s) && !s.once && !muted(x, s.author)) for (const k of s.stickers) if (k.kind === 'junta' && k.chain) { const c = by.get(k.chain) ?? { text: k.text, at: 0, who: new Set<string>() }; c.who.add(s.author); c.at = Math.max(c.at, s.at); by.set(k.chain, c); }
    return [...by].sort(([, a], [, b]) => b.who.size - a.who.size || b.at - a.at).slice(0, 10).map(([chain, c]) => ({ chain, text: c.text, n: c.who.size, mine: c.who.has(x.me), faces: [...c.who].filter((u) => u !== x.me).slice(-3).map((u) => person(x, u)) }));
  }),
  addStory: write('reels', obj(STORY), (x, i) => {
    limit(x, 'historia', 30, 36e5);
    const s = x.db.stories.put({ id: newId('s'), author: x.me, at: x.now, until: x.now + DAY, ...compose(x, i) });
    tell(x, s); reader.story?.(x, s); stir(x, s.chat); return { id: s.id };
  }),
  /** Como no Instagram: durante 15 minutos corrige-se, sem perder quem já viu nem o que respondeu. */
  editStory: write('reels', obj({ id, ...STORY }), (x, { id: sid, ...i }) => {
    const old = mine(x, sid); if (x.now - old.at >= EDIT) ban('Só podes editar uma história nos primeiros 15 minutos.');
    const next = compose(x, i, old), s = x.db.stories.put({ id: old.id, author: old.author, at: old.at, until: old.until, ...(old.removed && { removed: true }), edited: true, ...next }), keep = new Set(files(s)); drop(x, files(old).filter((k) => !keep.has(k)));
    tell(x, s, new Set(old.stickers.flatMap((k) => (k.kind === 'mencao' ? [k.text.replace(/^@/, '').toLowerCase()] : mentions(k.text))).map((h) => x.db.users.by('handle', h)[0]?.id ?? ''))); reader.story?.(x, s); stir(x, old.chat, s.chat); return { id: s.id };
  }),
  /** Quem vê pode mudar enquanto a história está no ar. */
  setStoryAudience: write('reels', obj({ id, audience: one('publico', 'amigos', 'proximos') }), (x, i) => { const s = mine(x, i.id); if (s.until <= x.now) ban('Esta história já passou das 24 horas.'); x.db.stories.patch(s.id, { audience: i.audience, chat: undefined }); stir(x, s.chat); }),
  /** A ordem dos destaques no perfil: o primeiro da lista fica à frente. */
  orderHighlights: write('people', obj({ ids: list(id, 100, 1) }), (x, i) => { i.ids.forEach((k, n) => { const h = need(x.db.highlights.get(k)); if (h.user !== x.me) ban('Este destaque não é teu.'); x.db.highlights.patch(k, { at: x.now - n }); }); changed(x, [x.me], 'people'); }),
  deleteStory: write('reels', obj({ id }), (x, i) => {
    const s = mine(x, i.id); x.db.storyViews.by('story', s.id).forEach((v) => x.db.storyViews.del(v.id)); x.db.stories.del(s.id);
    for (const h of x.db.highlights.by('user', x.me)) if (h.stories.includes(s.id)) { const left = h.stories.filter((k) => k !== s.id); if (left.length) x.db.highlights.patch(h.id, { stories: left, ...(h.cover === s.id && { cover: left[0]! }) }); else x.db.highlights.del(h.id); }
    drop(x, files(s)); stir(x, s.chat); changed(x, near(x), 'people');
  }),
  viewStory: write('reels', obj({ id }), (x, i) => { const s = seen(x, { id: i.id } as T.StoryRow); if (s.removed || (s.once && s.until <= x.now)) ban('Esta história já não está disponível.'); if (s.author === x.me) return; if (x.db.storyViews.has(`${s.id}:${x.me}`)) { if (s.once) ban('Esta história já foi vista.'); return; } x.db.storyViews.put({ id: `${s.id}:${x.me}`, story: s.id, user: x.me, at: x.now, answers: {} }); changed(x, [s.author], 'reels'); }),
  reactStory: write('reels', obj({ id, kind: opt(one(...REACTIONS)) }), (x, i) => {
    const s = seen(x, { id: i.id } as T.StoryRow), k = `${s.id}:${x.me}`, v = x.db.storyViews.get(k) ?? { id: k, story: s.id, user: x.me, at: x.now, answers: {} };
    if (s.once && s.author !== x.me && !x.db.storyViews.has(k)) ban('Abre primeiro a história.'); const { reaction: _r, ...rest } = v; x.db.storyViews.put(i.kind ? { ...rest, reaction: i.kind } : rest); if (i.kind) notify(x, s.author, 'historia', { href: '/', key: s.id }); changed(x, [s.author, x.me], 'reels');
  }),
  answerSticker: write('reels', obj({ id, sticker: id, answer: text(200, 1) }), (x, i) => {
    const s = seen(x, { id: i.id } as T.StoryRow), st = need(s.stickers.find((k) => k.id === i.sticker)), k = `${s.id}:${x.me}`;
    if (s.author === x.me) ban('Esta é a tua história. Deixa os outros responder.'); if ((st.kind === 'sondagem' || st.kind === 'quiz') && !st.options?.includes(i.answer)) ban('Essa opção não existe.');
    if (st.kind === 'escala' && !/^(100|\d{1,2})$/.test(i.answer)) ban('Escolhe um valor de 0 a 100.'); if (st.kind === 'contagem' && !['sim', 'nao'].includes(i.answer)) ban('Não percebemos essa resposta. Tenta outra vez.'); if (!['sondagem', 'quiz', 'pergunta', 'escala', 'contagem'].includes(st.kind)) ban('Este autocolante não tem resposta.');
    if (st.kind === 'quiz' && x.db.storyViews.get(k)?.answers[st.id] !== undefined) ban('Já respondeste a esta pergunta.');
    if (s.once && !x.db.storyViews.has(k)) ban('Abre primeiro a história.'); const v = x.db.storyViews.get(k) ?? { id: k, story: s.id, user: x.me, at: x.now, answers: {} }; x.db.storyViews.put({ ...v, answers: { ...v.answers, [st.id]: i.answer } }); changed(x, [s.author, x.me], 'reels'); return storyView(x, s).stickers.find((o) => o.id === st.id)!;
  }),
  getStoryViews: read('reels', obj({ id }), (x, i) => { const s = mine(x, i.id); return x.db.storyViews.by('story', s.id).sort((a, b) => b.at - a.at).map((v) => ({ person: person(x, v.user), at: v.at, reaction: v.reaction, answers: s.stickers.filter((k) => v.answers[k.id] !== undefined && v.answers[k.id] !== 'nao').map((k) => ({ q: k.text, a: k.kind === 'escala' ? `${v.answers[k.id]}%` : k.kind === 'contagem' ? 'quer ser lembrado' : v.answers[k.id]!, kind: k.kind })) })); }),
  getStoryArchive: read('reels', none, (x) => x.db.stories.by('author', x.me).sort((a, b) => b.at - a.at).slice(0, 300).map((s) => storyView(x, s))),
  getHighlight: read('people', obj({ id }), (x, i) => { const h = need(x.db.highlights.get(i.id)), stories = h.stories.map(k => x.db.stories.get(k)).filter((s): s is T.StoryRow => !!s && !s.removed && (s.author === x.me || !s.once) && seesStory(x, s)); if (!stories.length) ban('Não encontrámos este destaque.'); return { id: h.id, name: h.name, author: person(x, h.user), ...(h.cover && stories.some(s => s.id === h.cover) && { cover: h.cover }), stories: stories.map(s => storyView(x, s)) }; }),
  saveHighlight: write('people', obj({ id: opt(id), name: text(30, 1), stories: list(id, 100, 1), cover: opt(id) }), (x, i) => { i.stories.forEach((k) => { if (mine(x, k).once) ban('Uma história para ver uma vez não pode ser destacada.'); }); const old = x.db.highlights.get(i.id); if (old && old.user !== x.me) ban('Este destaque não é teu.'); x.db.highlights.put({ id: old?.id ?? newId('h'), user: x.me, name: i.name, stories: i.stories, at: old?.at ?? x.now, ...(i.cover && i.stories.includes(i.cover) && { cover: i.cover }) }); changed(x, [x.me], 'people'); }),
  deleteHighlight: write('people', obj({ id }), (x, i) => { if (x.db.highlights.get(i.id)?.user === x.me) x.db.highlights.del(i.id); changed(x, [x.me], 'people'); }),
};
/** Quem carregou em «Lembrar-me» recebe um aviso quando a contagem chega ao fim. */
export function remindCountdowns(x: Ctx) {
  for (const s of x.db.stories.all()) if (!s.removed) for (const k of s.stickers) if (k.kind === 'contagem' && k.at && k.at <= x.now && k.at > x.now - 36e5) for (const v of x.db.storyViews.by('story', s.id)) if (v.answers[k.id] === 'sim' && !x.db.notices.by('key', `${v.user}:contagem:${k.id}`).length) notify(as(x, v.user), v.user, 'contagem', { href: '/', key: k.id, name: clip(k.text, 40) });
}
/** A história acabou: quem perguntou fica a saber o que deu, uma vez só. */
export function closeStories(x: Ctx) {
  for (const s of x.db.stories.all()) { if (s.told || s.removed || s.until > x.now || s.until < x.now - DAY) continue; const asked = s.stickers.filter((k) => (k.kind === 'sondagem' || k.kind === 'quiz') && k.options); if (!asked.length) continue;
    x.db.stories.patch(s.id, { told: true }); const seen = x.db.storyViews.by('story', s.id);
    for (const k of asked) { const got = k.options!.map((o) => seen.filter((v) => v.answers[k.id] === o).length), n = got.reduce((a, b) => a + b, 0); if (!n) continue; const top = Math.max(...got), won = k.options!.filter((_, j) => got[j] === top), right = k.right === undefined ? 0 : got[k.right] ?? 0;
      notify(as(x, s.author), s.author, 'sondagem', { href: `/arquivo`, key: k.id, name: clip(k.text || (k.kind === 'quiz' ? 'O teu quiz' : 'A tua pergunta'), 60), text: k.kind === 'quiz' ? (n === 1 ? (right ? 'A única pessoa que respondeu acertou.' : 'Respondeu uma pessoa e não acertou.') : `Acertaram ${right} de ${n} pessoas.`) : won.length > 1 ? `Empate: ${won.join(', ')}` : `${won[0]} (${Math.round((top / n) * 100)}%)` }); } }
}
