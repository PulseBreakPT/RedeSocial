// Aniversários: os amigos veem o dia e o mês, nunca o ano nem a idade, e só se a pessoa deixar.
import { active, as, ban, blocked, changed, friendIds, friends, has, limit, need, notify, person, read, user, write, type Ctx } from './ctx';
import { id, none, obj, text } from './schema';
import { DAY, day } from './text';
import type * as T from './types';

/** Dias em que o mural fica aberto, a contar do aniversário. */
const OPEN = 7;
/** Quem nasceu a 29 de fevereiro festeja a 28 nos anos comuns. */
function around(birth: string, now: number) {
  const [, m = 1, d = 1] = birth.split('-').map(Number), today = Date.parse(day(now)), y = new Date(now).getUTCFullYear();
  const on = (year: number) => { const k = new Date(Date.UTC(year, m - 1, d)); return k.getUTCMonth() === m - 1 ? +k : Date.UTC(year, m, 0); };
  const year = on(y) <= today ? y : y - 1, next = on(y) >= today ? on(y) : on(y + 1);
  return { date: birth.slice(5, 10), year, since: Math.round((today - on(year)) / DAY), days: Math.round((next - today) / DAY) };
}
/** Contas anteriores a esta opção ficam fechadas: disseram-lhes que ninguém veria a data. */
export const showsBirthday = (x: Ctx, u: T.UserRow) => {
  if (u.id === x.me) return true; if (u.memorial) return false; const rule = u.settings.aniversario ?? 'ninguem';
  return rule !== 'ninguem' && active(x, u) && friends(x, u.id, x.me) && !blocked(x, u.id, x.me) && (rule === 'amigos' || has(x, 'proximo', u.id, x.me));
};
const wishId = (to: string, year: number, from: string) => `${to}:${year}:${from}`;

export const birthdays = {
  getBirthdays: read('people', none, (x): T.Birthday[] => friendIds(x, x.me).map((f) => x.db.users.get(f)).filter((u): u is T.UserRow => !!u && showsBirthday(x, u)).map((u) => { const k = around(u.birth, x.now); return { person: person(x, u), date: k.date, days: k.days, wished: k.since <= OPEN && x.db.wishes.has(wishId(u.id, k.year, x.me)) }; }).sort((a, b) => a.days - b.days || a.person.name.localeCompare(b.person.name, 'pt'))),
  getWall: read('people', obj({ who: id }), (x, i): T.Wall => {
    const u = user(x, i.who), mine = u.id === x.me; if (!showsBirthday(x, u)) return { open: false, today: false, wishes: [] };
    const k = around(u.birth, x.now), open = k.since <= OPEN, list = x.db.wishes.by('to', u.id).filter((w) => w.year === k.year && !blocked(x, w.from, x.me) && active(x, x.db.users.get(w.from)));
    return { open, today: k.days === 0, wishes: open || mine ? list.sort((a, b) => b.at - a.at).map((w) => ({ id: w.id, person: person(x, w.from), text: w.text, at: w.at, canDelete: mine || w.from === x.me })) : [] };
  }),
  wish: write('people', obj({ who: id, text: text(500, 1) }), (x, i) => {
    const u = user(x, i.who), k = around(u.birth, x.now); if (u.id === x.me || !showsBirthday(x, u)) ban('Não podes escrever neste mural.'); if (k.since > OPEN) ban('Este mural já fechou.');
    limit(x, 'parabens', 30); const wid = wishId(u.id, k.year, x.me), old = x.db.wishes.get(wid);
    x.db.wishes.put({ id: wid, to: u.id, from: x.me, year: k.year, text: i.text, at: old?.at ?? x.now });
    if (!old) notify(x, u.id, 'parabens', { href: '/aniversarios', key: String(k.year), text: i.text.slice(0, 120) });
    changed(x, [u.id, x.me], 'people');
  }),
  deleteWish: write('people', obj({ id }), (x, i) => { const w = need(x.db.wishes.get(i.id)); if (w.to !== x.me && w.from !== x.me) ban('Só quem escreveu ou quem recebeu pode apagar.'); x.db.wishes.del(w.id); changed(x, [w.to, w.from], 'people'); }, true),
};

/** Avisa uma pessoa dos amigos que fazem anos hoje. Correr duas vezes no mesmo dia não repete avisos. */
export function remindBirthdays(x: Ctx, who: string) {
  const mine = as(x, who), today = day(x.now);
  for (const f of friendIds(x, who)) { const u = x.db.users.get(f), key = `${f}:${today}`; if (!u || !showsBirthday(mine, u) || around(u.birth, x.now).days || x.db.notices.by('key', `${who}:aniversario:${key}`).length) continue; notify(as(x, f), who, 'aniversario', { href: '/aniversarios', key }); }
}
