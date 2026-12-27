import { friends, has, memberOf, minor, type Ctx } from './ctx';
import { DAY, fold, HOUR, MIN } from './text';
import type { PostRow, SignalRow } from './types';

export function bucket(key: string) {
  let n = 0;
  for (const c of key) n = (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0;
  return n % 100;
}
export const launch = Date.UTC(2026, 11, 26);
/** Pausa de governação: não reativar sem escolha informada, critérios de interrupção e validação. */
export const FEED_STUDY_ENABLED: boolean = false;
export const control = (x: Ctx) => FEED_STUDY_ENABLED && x.now >= launch && x.now < launch + 365 * DAY && bucket('ordem:' + x.me) < 5 && !minor(x, x.db.users.get(x.me)!);
export const readingTime = (text: string) => Math.min(120000, Math.max(3000, (text.match(/\S+/g)?.length ?? 0) * 220));
export function decay(s: SignalRow | undefined, now: number) {
  if (!s || !s.at || now <= s.at) return s;
  const factor = 2 ** (-(now - s.at) / (60 * DAY));
  const scale = (m: Record<string, number>) => Object.fromEntries(Object.entries(m).map(([k,v]) => [k, Math.abs(v * factor - v) < 0.00001 ? v : v * factor]));
  return { ...s, topics: scale(s.topics), authors: scale(s.authors), at: now };
}
export function eligible(x: Ctx, p: PostRow) {
  const author = x.db.users.get(p.author);
  if (!author) return false;
  if (p.author === x.me || friends(x, x.me, p.author)) return true;
  if (minor(x, author) && !minor(x, x.db.users.get(x.me)!)) return false;
  if (has(x, 'segue', x.me, p.author) || (p.group && memberOf(x, p.group))) return true;
  return !x.db.reports.by('target', p.id).some(r => r.state === 'aberta') &&
    !x.db.reports.by('owner', p.author).some(r => r.decision && r.decision !== 'nada' && (r.closed ?? 0) > x.now - 14 * DAY);
}
export function recommendable(x: Ctx, p: PostRow) {
  if (!eligible(x,p)) return false;
  for (const id of [p.repost, p.quote, p.duet]) {
    const source = id && x.db.posts.get(id);
    if (source && !eligible(x, source)) return false;
  }
  return true;
}
// Indicador de círculos distintos, sem inferir convicções ou expor as ligações.
export function bridge(x: Ctx, id: string, author: string) {
  const people = x.db.reactions.by('target', id).filter(r => r.user !== author && r.kind === 'gosto').slice(0, 40);
  return people.some(r => friends(x, author, r.user)) && people.some(r => !friends(x, author, r.user));
}
export function friction(x: Ctx, p: PostRow, now: number) {
  const bait = /\b(comenta(m)?\s+["'«]?(sim|nao|eu|quero|feito)|marca\s+(\d+|dois|tres|quatro|cinco)\s+amig[oa]s|partilha se)\b/.test(fold(p.text));
  const fast = x.db.posts.by('repost',p.id).filter(r => r.at > now - 10 * MIN && r.at <= now).length >= 20;
  return (bait ? 0.3 : 1) * (fast ? 0.4 : 1);
}
export const hiddenLikes = (x: Ctx, author: string, at?: number) => {
  const u = x.db.users.get(author), me = x.db.users.get(x.me)!;
  return (at !== undefined && at > x.now - HOUR) || minor(x, me) || !!me.settings.esconderGostos ||
    (!!u && minor(x, u) && author !== x.me && !friends(x, author, x.me));
};
