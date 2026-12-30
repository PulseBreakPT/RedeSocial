// O alcance do que cada pessoa publica. Só conta o que é dela e só ela o vê: nada de tabelas entre pessoas nem de nomes de quem passou.
import { active, read, type Ctx } from './ctx';
import { postView } from './posts';
import { obj, one } from './schema';
import { DAY } from './text';
import type * as T from './types';

export interface Numbers {
  /** Pessoas diferentes que viram alguma coisa minha, e as da mesma altura anterior. */ people: number; peopleBefore: number;
  views: number; likes: number; comments: number; posts: number;
  /** Quem me segue agora, e quem chegou nesta altura e na anterior. */ followers: number; joined: number; joinedBefore: number;
  /** Pessoas alcançadas em cada dia, do mais antigo para o mais novo. `at` é o fim do dia contado. */ days: { at: number; people: number }[];
  /** As publicações desta altura que chegaram a mais gente. */ best: { post: T.Post; people: number; likes: number; comments: number }[];
}
function numbers(x: Ctx, span: number): Numbers {
  const start = x.now - span * DAY, before = start - span * DAY, here = (id: string) => id !== x.me && active(x, x.db.users.get(id));
  const mine = x.db.posts.by('author', x.me).filter((p) => p.status === 'publicado' && !p.repost && p.at <= x.now), now = new Set<string>(), old = new Set<string>(), days = Array.from({ length: span }, () => new Set<string>());
  let views = 0, likes = 0, comments = 0;
  const each = mine.map((p) => {
    const seen = x.db.views.by('post', p.id).filter((v) => here(v.user)), liked = x.db.reactions.by('target', p.id).filter((r) => here(r.user)), said = x.db.comments.by('post', p.id).filter((c) => here(c.author));
    for (const v of seen) { if (v.at > start) { views++; now.add(v.user); days[Math.min(span - 1, Math.max(0, Math.floor((v.at - start) / DAY)))]!.add(v.user); } else if (v.at > before) old.add(v.user); }
    likes += liked.filter((r) => r.at > start).length; comments += said.filter((c) => c.at > start).length;
    return { p, people: seen.length, likes: liked.length, comments: said.length };
  });
  const follow = x.db.edges.by('to', `segue:${x.me}`).filter((e) => here(e.from)), fresh = mine.filter((p) => p.at > start);
  return {
    people: now.size, peopleBefore: old.size, views, likes, comments, posts: fresh.length,
    followers: follow.length, joined: follow.filter((e) => e.at > start).length, joinedBefore: follow.filter((e) => e.at > before && e.at <= start).length,
    days: days.map((d, i) => ({ at: start + (i + 1) * DAY, people: d.size })),
    best: each.filter((k) => k.p.at > start && k.people + k.likes + k.comments > 0).sort((a, b) => b.people - a.people || b.likes + b.comments - a.likes - a.comments || b.p.at - a.p.at).slice(0, 5).map(({ p, ...k }) => ({ post: postView(x, p, { depth: 0 }), ...k })),
  };
}
export const numeros = {
  /** Sete ou vinte e oito dias: as visualizações só se guardam sessenta, e assim há sempre com que comparar. */
  getNumbers: read('posts', obj({ days: one('7', '28') }), (x, i): Numbers => numbers(x, Number(i.days))),
};
