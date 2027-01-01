// Que ligações entre pessoas se podem mostrar a quem pergunta, e o que delas se pode dizer. Só depende do contexto, para qualquer parte do motor o poder usar.
import { active, allows, blocked, face, friendIds, minor, muted, protectedProfile, type Ctx } from './ctx';
import type * as T from './types';

// An association belongs to both people. A legacy public setting cannot expose a
// protected profile's graph, and another person's list cannot reveal a hidden peer.
export const canSeeLinks=(x:Ctx,u:T.UserRow|undefined):u is T.UserRow=>active(x,u)&&!blocked(x,x.me,u.id)&&!protectedProfile(x,u)&&allows(x,u.id,u.settings.verAmigos)&&(!u.settings.privado||allows(x,u.id,'amigos'));
const visibleRelation=(x:Ctx,owner:string,id:string)=>{const u=x.db.users.get(id);return active(x,u)&&!blocked(x,x.me,id)&&(owner===x.me||id===x.me||canSeeLinks(x,u));};
export const linkIds=(x:Ctx,u:T.UserRow,what:'amigos'|'seguidores'|'segue')=>(what==='seguidores'?x.db.edges.by('to',`segue:${u.id}`).map(e=>e.from):x.db.edges.by('from',`${what==='amigos'?'amigo':'segue'}:${u.id}`).map(e=>e.to)).filter(id=>visibleRelation(x,u.id,id));
/** Os amigos de alguém, quando essa lista está à vista de quem pergunta. */
export const shownFriends = (x: Ctx, who: string) => { const u = x.db.users.get(who); return canSeeLinks(x, u) ? linkIds(x, u, 'amigos') : []; };
/** Amigos meus que viram uma coisa, de entre `ids`, e só os que aceitaram que isso se saiba. Se só a viam amigos de quem a publicou, a pessoa só conta quando essa amizade já está à vista: de outra forma, isto é que a contava. */
export function sawToo(x: Ctx, ids: string[], author: string, open: boolean): T.Some | undefined {
  const near = ids.filter((f) => { const u = x.db.users.get(f); return f !== x.me && f !== author && active(x, u) && !u.memorial && !minor(x, u) && !!u.settings.vistos && !muted(x, f) && !blocked(x, author, f) && !blocked(x, x.me, f); });
  if (!near.length) return; const known = open ? undefined : new Set(author === x.me ? friendIds(x, x.me) : shownFriends(x, author)), list = known ? near.filter((f) => known.has(f)) : near;
  return list.length ? { n: list.length, who: list.slice(0, 3).map((f) => face(x, x.db.users.get(f)!)) } : undefined;
}
