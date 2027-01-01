// Ferramentas de quem gere uma comunidade: guias com o melhor arrumado por temas, e os números para perceber como ela anda.
import { ban, canSeeGroup, changed, isMine, memberOf, need, rank, ownerOf, read, seesPost, write, type Ctx } from './ctx';
import { lead, memberIds } from './groups';
import { postView } from './posts';
import { bool, Fault, id, obj, one, opt, text } from './schema';
import { clip, DAY, newId } from './text';
import type * as T from './types';

const GUIDES = 20, IN_GUIDE = 50;
export interface Guide { id: string; title: string; about?: string; n: number; /** Lê-se por ordem, e cada um marca o que já fez. */ course?: boolean; /** Quantas lições já fiz. */ done?: number; /** Só para a equipa, a partir de cinco pessoas: quantas começaram e quantas acabaram. */ taken?: { began: number; ended: number }; /** A fotografia da primeira publicação que tenha uma. */ photo?: string; /** Os primeiros títulos, para se ver o que lá está. */ peek: string[]; /** Já tem a publicação por que se perguntou. */ has?: boolean }
const openGroup = (x: Ctx, gid: string) => { const g = need(x.db.groups.get(gid), 'Esta comunidade já não existe.'); if (!canSeeGroup(x, g)) ban('Só quem é da comunidade vê os guias.'); return g; };
const inside = (x: Ctx, g: T.GroupRow, k: T.GuideRow) => k.posts.map((p) => x.db.posts.get(p)).filter((p): p is T.PostRow => !!p && p.group === g.id && p.status === 'publicado' && seesPost(x, p));
const title = (p: T.PostRow) => clip(p.text || p.words?.lines.join(' ') || p.poll?.options.map((o) => o.label).join(', ') || 'Fotografia ou vídeo', 80);
function view(x: Ctx, g: T.GroupRow, k: T.GuideRow, post?: string): Guide {
  const all = inside(x, g, k), photo = all.filter((p) => !p.sensitive && !p.warn).flatMap((p) => p.media).find((m) => m.kind === 'foto')?.id;
  const mine = k.course && all.length ? memberOf(x, g.id) : undefined, done = new Set(mine?.done), ids = all.map((p) => p.id), crew = mine && rank(mine) >= 1 ? x.db.members.by('group', `membro:${g.id}`).filter((m) => ids.some((p) => m.done?.includes(p))) : [];
  return { id: k.id, title: k.title, n: all.length, ...(k.course && { course: true, done: ids.filter((p) => done.has(p)).length }), ...(crew.length >= 5 && { taken: { began: crew.length, ended: crew.filter((m) => ids.every((p) => m.done!.includes(p))).length } }), peek: all.slice(0, 3).map(title), ...(k.about && { about: k.about }), ...(photo && { photo }), ...(post && { has: k.posts.includes(post) }) };
}

export interface GroupNumbers {
  /** Quem publicou, comentou ou reagiu, e quantos tinham sido antes. */ active: number; activeBefore: number; /** Quem passou por lá e leu. */ readers: number;
  posts: number; postsBefore: number; comments: number; reactions: number; members: number; joined: number; joinedBefore: number;
  /** Publicações, comentários e reações de cada dia, do mais antigo para o mais novo. */ days: { at: number; n: number }[];
  /** Hora de Portugal a que a comunidade mexe mais, quando já há movimento que chegue para o dizer. */ peak?: number;
  /** As conversas que mais gente juntaram. */ best: T.Post[]; /** O que ainda ninguém respondeu, do mais recente para o mais antigo. */ quiet: T.Post[];
}
const hourOf = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', hour: '2-digit', hourCycle: 'h23' });
function numbers(x: Ctx, g: T.GroupRow, span: number): GroupNumbers {
  const d = x.db, start = x.now - span * DAY, before = start - span * DAY, all = d.posts.by('group', g.id).filter((p) => p.status === 'publicado' && p.at <= x.now), now = new Set<string>(), old = new Set<string>(), readers = new Set<string>();
  const days = Array.from({ length: span }, (_, k) => ({ at: start + (k + 1) * DAY, n: 0 })), hours = new Array<number>(24).fill(0); let moves = 0;
  const act = (who: string, at: number) => { if (at > start) { now.add(who); moves++; days[Math.min(span - 1, Math.max(0, Math.floor((at - start) / DAY)))]!.n++; hours[Number(hourOf.format(at))]!++; } else if (at > before) old.add(who); };
  let comments = 0, reactions = 0; const heat = new Map<string, number>();
  for (const p of all) {
    act(ownerOf(p), p.at); const said = d.comments.by('post', p.id).filter((c) => !c.hidden), liked = [...d.reactions.by('target', p.id), ...said.flatMap((c) => d.reactions.by('target', c.id))];
    for (const c of said) { act(ownerOf(c), c.at); if (c.at > start) comments++; } for (const r of liked) { act(r.user, r.at); if (r.at > start) reactions++; }
    for (const v of d.views.by('post', p.id)) if (v.at > start) readers.add(v.user);
    heat.set(p.id, new Set([...said.map(ownerOf), ...liked.map((r) => r.user)].filter((u) => u !== ownerOf(p))).size);
  }
  const fresh = all.filter((p) => p.at > start && !p.chain), members = d.members.by('group', `membro:${g.id}`), show = (l: T.PostRow[]) => l.filter((p) => seesPost(x, p)).slice(0, 5).map((p) => postView(x, p, { depth: 0 }));
  return {
    active: now.size, activeBefore: old.size, readers: readers.size, posts: fresh.length, postsBefore: all.filter((p) => p.at > before && p.at <= start && !p.chain).length, comments, reactions,
    members: g.crowd + members.length, joined: members.filter((m) => m.at > start).length, joinedBefore: members.filter((m) => m.at > before && m.at <= start).length, days, ...(moves >= 20 && { peak: hours.indexOf(Math.max(...hours)) }),
    best: show(fresh.filter((p) => heat.get(p.id)! > 0).sort((a, b) => heat.get(b.id)! - heat.get(a.id)! || b.at - a.at)),
    quiet: show(fresh.filter((p) => !isMine(x, p) && p.comments !== 'ninguem' && !p.repost && !d.comments.by('post', p.id).some((c) => ownerOf(c) !== ownerOf(p))).sort((a, b) => b.at - a.at)),
  };
}

export const gestao = {
  getGuides: read('groups', obj({ id, post: opt(id) }), (x, i) => { const g = openGroup(x, i.id); return (g.guides ?? []).map((k) => view(x, g, k, i.post)); }),
  getGuide: read('groups', obj({ id, guide: id }), (x, i) => { const g = openGroup(x, i.id), k = need(g.guides?.find((r) => r.id === i.guide), 'Este guia já não existe.'); return { ...view(x, g, k), ticked: (memberOf(x, g.id)?.done ?? []).filter((p) => k.posts.includes(p)), posts: inside(x, g, k).map((p) => postView(x, p, { depth: 0 })) }; }),
  /** Criar um guia, já com uma publicação se for caso disso, ou mudar-lhe o nome e o lugar. */
  saveGuide: write('groups', obj({ id, guide: opt(id), title: text(60, 2), about: opt(text(200)), course: opt(bool), post: opt(id), /** Sobe ou desce um lugar. */ move: opt(one('cima', 'baixo')) }), (x, i) => {
    const { g } = lead(x, i.id, 1), all = [...(g.guides ?? [])], at = i.guide ? all.findIndex((k) => k.id === i.guide) : -1; if (i.guide && at < 0) throw new Fault('Este guia já não existe.', 'nada');
    if (!i.guide && all.length >= GUIDES) throw new Fault(`Uma comunidade leva até ${GUIDES} guias. Junta dois ou apaga um.`, 'limite'); if (all.some((k, n) => n !== at && k.title.toLowerCase() === i.title.toLowerCase())) throw new Fault('Já há um guia com esse nome.');
    const row: T.GuideRow = at < 0 ? { id: newId('gu'), title: i.title, posts: i.post ? [fits(x, g, i.post).id] : [], at: x.now } : { ...all[at]!, title: i.title }; if (i.about !== undefined) { if (i.about) row.about = i.about; else delete row.about; } if (i.course !== undefined) { if (i.course) row.course = true; else delete row.course; }
    if (at < 0) all.push(row); else { all.splice(at, 1); all.splice(Math.max(0, Math.min(all.length, at + (i.move === 'cima' ? -1 : i.move === 'baixo' ? 1 : 0))), 0, row); }
    x.db.groups.patch(g.id, { guides: all }); changed(x, memberIds(x, g.id), 'groups'); return { id: row.id };
  }),
  dropGuide: write('groups', obj({ id, guide: id }), (x, i) => { const { g } = lead(x, i.id, 1); x.db.groups.patch(g.id, { guides: (g.guides ?? []).filter((k) => k.id !== i.guide) }); changed(x, memberIds(x, g.id), 'groups'); }),
  guidePost: write('groups', obj({ id, guide: id, post: id, on: bool }), (x, i) => {
    const { g } = lead(x, i.id, 1), k = need(g.guides?.find((r) => r.id === i.guide), 'Este guia já não existe.'), rest = k.posts.filter((p) => p !== i.post && x.db.posts.has(p));
    if (i.on && rest.length >= IN_GUIDE) throw new Fault(`Um guia leva até ${IN_GUIDE} publicações. Começa outro.`, 'limite'); if (i.on) fits(x, g, i.post);
    x.db.groups.patch(g.id, { guides: g.guides!.map((r) => (r.id === k.id ? { ...r, posts: i.on ? [...rest, i.post] : rest } : r)) }); changed(x, memberIds(x, g.id), 'groups');
  }),
  /** Num curso a ordem conta: sobe ou desce uma lição. */
  moveLesson: write('groups', obj({ id, guide: id, post: id, move: one('cima', 'baixo') }), (x, i) => {
    const { g } = lead(x, i.id, 1), k = need(g.guides?.find((r) => r.id === i.guide), 'Este guia já não existe.'), all = k.posts.filter((p) => x.db.posts.has(p)), at = all.indexOf(i.post); if (at < 0) throw new Fault('Esta publicação já não está no guia.', 'nada');
    all.splice(at, 1); all.splice(Math.max(0, Math.min(all.length, at + (i.move === 'cima' ? -1 : 1))), 0, i.post); x.db.groups.patch(g.id, { guides: g.guides!.map((r) => (r.id === k.id ? { ...r, posts: all } : r)) }); changed(x, memberIds(x, g.id), 'groups');
  }),
  /** Marcar uma lição como feita. Fica só para quem a marca. */
  doneLesson: write('groups', obj({ id, guide: id, post: id, on: bool }), (x, i) => {
    const g = openGroup(x, i.id), m = memberOf(x, g.id); if (!m) return ban('Entra na comunidade para guardares o teu progresso.'); const k = need(g.guides?.find((r) => r.id === i.guide), 'Este guia já não existe.'); if (!k.course || !inside(x, g, k).some((p) => p.id === i.post)) ban('Esta lição já não está disponível.');
    const rest = (m.done ?? []).filter((p) => p !== i.post && x.db.posts.has(p)); x.db.members.patch(m.id, { done: i.on ? [...rest, i.post].slice(-500) : rest }); changed(x, [x.me], 'groups');
  }),
  /** Como anda a comunidade, só em somas: quem gere vê o movimento, nunca o que cada pessoa leu ou deixou de ler. */
  getGroupNumbers: read('groups', obj({ id, days: one('7', '28') }), (x, i): GroupNumbers => numbers(x, lead(x, i.id, 1).g, Number(i.days))),
};
function fits(x: Ctx, g: T.GroupRow, pid: string) { const p = x.db.posts.get(pid); if (!p || p.group !== g.id || p.status !== 'publicado' || !seesPost(x, p)) return ban('Um guia só leva publicações desta comunidade.'); return p; }
