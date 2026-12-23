import { ban, changed, friendIds, has, limit, muted, need, notify, own, person, read, seesStory, write, type Ctx } from './ctx';
import { bool, Fault, id, int, list, none, num, obj, one, opt, text, url, type Infer } from './schema';
import { DAY, newId } from './text';
import { REACTIONS } from './types';
import type * as T from './types';

export const mediaShape = {
  id, kind: one('foto', 'video', 'audio', 'ficheiro'), alt: opt(text(500)), filter: opt(text(200)), from: opt(num(0, 36000)), to: opt(num(0, 36000)),
  captions: opt(list(obj({ at: num(0, 36000), to: num(0, 36000), text: text(200) }), 400)), tags: opt(list(obj({ user: id, x: num(0, 1), y: num(0, 1) }), 20)),
};
export const mediaIn = obj(mediaShape);
/** Junta o que a pessoa escolheu ao que o servidor sabe do ficheiro (tipo, tamanho, medidas). */
export function useMedia(x: Ctx, m: Infer<typeof mediaShape>): T.MediaUse {
  own(x, [m.id]); const f = x.db.media.get(m.id)!;
  const { id: mid, kind: _k, ...edit } = m;
  return { ...edit, id: mid, kind: f.kind, name: f.name, size: f.size, ...(f.w && { w: f.w }), ...(f.h && { h: f.h }), ...(f.dur && { dur: f.dur }) } as T.MediaUse;
}
const mine = (x: Ctx, sid: string) => { const s = need(x.db.stories.get(sid), 'Esta história já não existe.'); if (s.author !== x.me) ban('Esta história não é tua.'); return s; };
const seen = (x: Ctx, s: T.StoryRow) => { const s2 = need(x.db.stories.get(s.id)); if (!seesStory(x, s2)) ban('Esta história não está disponível.'); return s2; };

export function storyView(x: Ctx, s: T.StoryRow): T.Story {
  const v = x.db.storyViews.get(`${s.id}:${x.me}`), all = x.db.storyViews.by('story', s.id), own = s.author === x.me;
  return {
    id: s.id, at: s.at, until: s.until, text: s.text, tone: s.tone, audience: s.audience, once: !!s.once, seen: own || !!v, ai: !!s.ai, ...(s.media && { media: s.media }), ...(s.music && { music: s.music }), ...(v?.reaction && { mine: v.reaction }), ...(own && { views: all.length }),
    stickers: s.stickers.map((k) => { const ans = v?.answers[k.id], open = own || ans !== undefined; return { ...k, ...(ans !== undefined && { mine: ans }), ...(k.kind === 'sondagem' && open && { tally: Object.fromEntries((k.options ?? []).map((o) => [o, all.filter((a) => a.answers[k.id] === o).length])) }) }; }),
  };
}

export const stories = {
  getReels: read('reels', none, (x) => {
    const people = new Set([x.me, ...friendIds(x, x.me), ...x.db.edges.by('from', `segue:${x.me}`).map((e) => e.to)]);
    const reels: T.Reel[] = [];
    for (const u of people) {
      if (u !== x.me && muted(x, u)) continue;
      const list = x.db.stories.by('author', u).filter((s) => s.until > x.now && !s.removed && seesStory(x, s) && !(s.once && u !== x.me && x.db.storyViews.has(`${s.id}:${x.me}`))).sort((a, b) => a.at - b.at).map((s) => storyView(x, s));
      if (list.length) reels.push({ author: person(x, u), stories: list, seen: list.every((s) => s.seen), close: list.some((s) => s.audience === 'proximos') });
    }
    return reels.sort((a, b) => Number(b.author.id === x.me) - Number(a.author.id === x.me) || Number(a.seen) - Number(b.seen) || Number(has(x, 'favorito', x.me, b.author.id)) - Number(has(x, 'favorito', x.me, a.author.id)) || b.stories.at(-1)!.at - a.stories.at(-1)!.at);
  }),
  addStory: write('reels', obj({
    text: text(280), tone: int(0, 5), media: opt(mediaIn), music: opt(text(30)), audience: one('publico', 'amigos', 'proximos'), once: opt(bool), ai: opt(bool),
    stickers: list(obj({ kind: one('sondagem', 'pergunta', 'contagem', 'link', 'mencao', 'local', 'emoji'), text: text(120), options: opt(list(text(30, 1), 4, 2)), at: opt(int(0, 9e15)), url: opt(url), y: num(0, 1) }), 5),
  }), (x, i) => {
    limit(x, 'historia', 30, 36e5);
    if (!i.text && !i.media && !i.stickers.length) throw new Fault('Escreve alguma coisa ou escolhe uma fotografia ou vídeo.');
    if (i.stickers.some((s) => s.kind === 'sondagem' && !s.options)) throw new Fault('A sondagem precisa de duas opções.');
    const s = x.db.stories.put({ id: newId('s'), author: x.me, at: x.now, until: x.now + DAY, text: i.text, tone: i.tone, audience: i.audience, stickers: i.stickers.map((k) => ({ id: newId('k'), ...k })), ...(i.media && { media: useMedia(x, i.media) }), ...(i.music && { music: i.music }), ...(i.once && { once: true }), ...(i.ai && { ai: true }) });
    for (const k of s.stickers) if (k.kind === 'mencao') { const u = x.db.users.by('handle', k.text.replace(/^@/, '').toLowerCase())[0]; if (u) notify(x, u.id, 'mencao', { href: '/', key: s.id, name: 'numa história' }); }
    changed(x, [x.me, ...friendIds(x, x.me), ...x.db.edges.by('to', `segue:${x.me}`).map((e) => e.from)], 'reels'); return { id: s.id };
  }),
  deleteStory: write('reels', obj({ id }), (x, i) => {
    const s = mine(x, i.id); x.db.storyViews.by('story', s.id).forEach((v) => x.db.storyViews.del(v.id)); x.db.stories.del(s.id);
    for (const h of x.db.highlights.by('user', x.me)) if (h.stories.includes(s.id)) { const left = h.stories.filter((k) => k !== s.id); if (left.length) x.db.highlights.patch(h.id, { stories: left }); else x.db.highlights.del(h.id); }
    if (s.media) { x.db.media.del(s.media.id); x.env.dropMedia([s.media.id]); } changed(x, [x.me, ...friendIds(x, x.me)], 'reels', 'people');
  }),
  viewStory: write('reels', obj({ id }), (x, i) => { const s = seen(x, { id: i.id } as T.StoryRow); if (s.author === x.me || x.db.storyViews.has(`${s.id}:${x.me}`)) return; x.db.storyViews.put({ id: `${s.id}:${x.me}`, story: s.id, user: x.me, at: x.now, answers: {} }); changed(x, [s.author], 'reels'); }),
  reactStory: write('reels', obj({ id, kind: opt(one(...REACTIONS)) }), (x, i) => {
    const s = seen(x, { id: i.id } as T.StoryRow), k = `${s.id}:${x.me}`, v = x.db.storyViews.get(k) ?? { id: k, story: s.id, user: x.me, at: x.now, answers: {} };
    const { reaction: _r, ...rest } = v; x.db.storyViews.put(i.kind ? { ...rest, reaction: i.kind } : rest); if (i.kind) notify(x, s.author, 'historia', { href: '/', key: s.id }); changed(x, [s.author, x.me], 'reels');
  }),
  answerSticker: write('reels', obj({ id, sticker: id, answer: text(200, 1) }), (x, i) => {
    const s = seen(x, { id: i.id } as T.StoryRow), st = need(s.stickers.find((k) => k.id === i.sticker)), k = `${s.id}:${x.me}`;
    if (st.kind === 'sondagem' && !st.options?.includes(i.answer)) ban('Essa opção não existe.'); if (st.kind !== 'sondagem' && st.kind !== 'pergunta') ban('Este autocolante não tem resposta.');
    const v = x.db.storyViews.get(k) ?? { id: k, story: s.id, user: x.me, at: x.now, answers: {} }; x.db.storyViews.put({ ...v, answers: { ...v.answers, [st.id]: i.answer } }); changed(x, [s.author, x.me], 'reels');
  }),
  getStoryViews: read('reels', obj({ id }), (x, i) => { const s = mine(x, i.id); return x.db.storyViews.by('story', s.id).sort((a, b) => b.at - a.at).map((v) => ({ person: person(x, v.user), at: v.at, reaction: v.reaction, answers: s.stickers.filter((k) => v.answers[k.id] !== undefined).map((k) => ({ q: k.text, a: v.answers[k.id]! })) })); }),
  getStoryArchive: read('reels', none, (x) => x.db.stories.by('author', x.me).sort((a, b) => b.at - a.at).slice(0, 300).map((s) => storyView(x, s))),
  getHighlight: read('people', obj({ id }), (x, i) => { const h = need(x.db.highlights.get(i.id)), s0 = x.db.stories.get(h.stories[0]); if (h.user !== x.me && s0 && !seesStory(x, s0)) ban('Este destaque não está disponível.'); return { id: h.id, name: h.name, author: person(x, h.user), stories: h.stories.map((k) => x.db.stories.get(k)).filter((s): s is T.StoryRow => !!s && !s.removed && seesStory(x, s)).map((s) => storyView(x, s)) }; }),
  saveHighlight: write('people', obj({ id: opt(id), name: text(30, 1), stories: list(id, 100, 1) }), (x, i) => { i.stories.forEach((k) => mine(x, k)); const old = x.db.highlights.get(i.id); if (old && old.user !== x.me) ban('Este destaque não é teu.'); x.db.highlights.put({ id: old?.id ?? newId('h'), user: x.me, name: i.name, stories: i.stories, at: old?.at ?? x.now }); changed(x, [x.me], 'people'); }),
  deleteHighlight: write('people', obj({ id }), (x, i) => { if (x.db.highlights.get(i.id)?.user === x.me) x.db.highlights.del(i.id); changed(x, [x.me], 'people'); }),
};
