// O que uma comunidade decide sozinha quando alguém escreve: palavras a vigiar, regras que juntam condições e etiquetas que aparecem por si.
import { ANON, memberOf, notify, rank, wordIn, type Ctx } from './ctx';
import type { Db } from './store';
import { clip, DAY, day, links, newId } from './text';
import type * as T from './types';

export interface Said { text: string; media?: readonly unknown[]; link?: unknown }
const done = (x: Ctx, gid: string, who: string) => [...x.db.posts.by('author', who), ...x.db.posts.by('veil', who)].filter((p) => p.group === gid && !p.chain);
/** O que esta pessoa lá publicou nas últimas 24 horas, com nome e sem ele. */
export const lately = (x: Ctx, gid: string, who = x.me) => done(x, gid, who).filter((p) => p.created > x.now - DAY && ['publicado', 'pendente'].includes(p.status)).length;
const MET: Record<T.Cond['k'], (x: Ctx, g: T.GroupRow, who: string, s: Said, c: T.Cond) => boolean> = {
  conta: (x, _g, who, _s, c) => (x.db.users.get(who)?.at ?? 0) > x.now - (c.n ?? 7) * DAY,
  membro: (x, g, who, _s, c) => (memberOf(x, g.id, who)?.at ?? x.now) > x.now - (c.n ?? 7) * DAY,
  primeira: (x, g, who) => !done(x, g.id, who).some((p) => p.status === 'publicado'),
  ligacao: (_x, _g, _w, s) => !!s.link || links(s.text).length > 0,
  imagem: (_x, _g, _w, s) => !!s.media?.length,
  semImagem: (_x, _g, _w, s) => !s.media?.length,
  curta: (_x, _g, _w, s, c) => s.text.trim().length < (c.n ?? 20),
  palavra: (_x, _g, _w, s, c) => !!wordIn(c.t, s.text),
  vezes: (x, g, who, _s, c) => lately(x, g.id, who) >= (c.n ?? 3),
};
/** As regras que se cumprem por inteiro. Quem modera fica de fora. */
export const caught = (x: Ctx, g: T.GroupRow, who: string, on: 'publicacao' | 'comentario', s: Said) => (rank(memberOf(x, g.id, who)) >= 1 ? [] : (g.combos ?? []).filter((r) => (r.on === 'tudo' || r.on === on) && r.when.length > 0 && r.when.every((c) => MET[c.k](x, g, who, s, c))));
export const refusal = (rules: T.ComboRow[]) => { const r = rules.find((k) => k.then === 'recusa'); return r && (r.say || 'Isto não cabe nas regras desta comunidade. Lê-as e tenta de outra maneira.'); };

/** Avisa a equipa do que pediu para vigiar. Quem escreveu não fica a saber, e nada fica travado. */
export function watchOver(x: Ctx, gid: string, who: string, s: Said, at: { post: string; comment?: string; veiled?: boolean }, /** O que já lá estava, para uma correção não repetir o aviso. */ before?: string) {
  const g = x.db.groups.get(gid); if (!g || rank(memberOf(x, gid, who)) >= 1) return;
  const word = wordIn(g.watch, s.text), known = before !== undefined && word !== undefined && wordIn(word, before), rules = before === undefined && caught(x, g, who, at.comment ? 'comentario' : 'publicacao', s).some((r) => r.then === 'avisa');
  const why = word && !known ? `Expressão «${clip(word, 40)}»` : rules ? 'Cumpre uma das vossas regras' : undefined; if (!why) return;
  const same = (a: T.AlertRow) => a.post === at.post && a.comment === at.comment; x.db.groups.patch(gid, { alerts: [...(g.alerts ?? []).filter((a) => !same(a)), { id: newId('al'), post: at.post, ...(at.comment && { comment: at.comment }), why, at: x.now }].slice(-60) });
  for (const m of x.db.members.by('group', `membro:${gid}`)) if (rank(m) >= 1 && m.user !== who) notify(x, m.user, 'grupoAlerta', { from: at.veiled ? ANON : who, key: at.comment ?? at.post, href: `/p/${at.post}${at.comment ? `?c=${at.comment}` : ''}`, name: g.name, text: why });
}

// ---------- etiquetas que aparecem sozinhas ----------
const FRESH = 14 * DAY, SPAN = 28 * DAY, tops = new WeakMap<Db, Map<string, { at: number; who: Set<string> }>>();
/** Quem mais participou no último mês: pelo menos cinco vezes, em três dias diferentes. O que saiu sem nome não conta, para não o denunciar. */
function busiest(x: Ctx, g: T.GroupRow) {
  let all = tops.get(x.db); if (!all) tops.set(x.db, all = new Map()); const old = all.get(g.id); if (old && old.at <= x.now && old.at > x.now - 10 * 6e4) return old.who;
  const seen = new Map<string, { n: number; days: Set<string> }>(), add = (who: string, at: number, n: number) => { if (at <= x.now - SPAN || rank(memberOf(x, g.id, who)) < 0) return; const r = seen.get(who) ?? { n: 0, days: new Set<string>() }; r.n += n; r.days.add(day(at)); seen.set(who, r); };
  for (const p of x.db.posts.by('group', g.id)) { if (p.status !== 'publicado' || p.at > x.now) continue; if (!p.veil && !p.chain) add(p.author, p.at, 2); for (const c of x.db.comments.by('post', p.id)) if (!c.veil && !c.hidden) add(c.author, c.at, 1); }
  const room = Math.min(5, Math.max(1, Math.floor(x.db.members.count('group', `membro:${g.id}`) / 10))), who = new Set([...seen].filter(([, r]) => r.n >= 5 && r.days.size >= 3).sort((a, b) => b[1].n - a[1].n).slice(0, room).map(([k]) => k));
  all.set(g.id, { at: x.now, who }); return who;
}
export function autoTag(x: Ctx, g: T.GroupRow | undefined, who: string): T.AutoTag | undefined {
  if (!g?.auto?.badges) return; const m = memberOf(x, g.id, who); if (!m) return;
  return busiest(x, g).has(who) ? 'ativo' : m.role === 'membro' && m.at > x.now - FRESH ? 'novo' : undefined;
}
