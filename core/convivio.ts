// O que junta pessoas fora do feed: a pergunta que todos recebem no mesmo dia, quem vive na mesma terra e um aceno.
import { askOf } from './ask';
import { active, ban, blocked, changed, edgeId, friends, limit, minor, need, notify, person, read, user, write } from './ctx';
import { endOf, eventView, seesEvent, tripOf, tripsTo } from './events';
import { mutuals } from './people';
import { listed } from './posts';
import { id, none, obj, one, opt, text } from './schema';
import { DAY, fold, HOUR, MIN } from './text';

/** Compara localidades sem ligar a acentos nem a maiúsculas. */
const same = (a: string | undefined, b: string) => !!a && fold(a).trim() === b;

/** O que um aceno pode querer dizer, para além de olá. */
const WAVE = { abraco: 'Manda-te um abraço.', saudades: 'Tem saudades tuas.', cafe: 'Vai um café?' } as const;

export const convivio = {
  getDaily: read('posts', none, (x) => {
    const ask = askOf(x.now), posts = x.db.posts.all().filter((p) => p.daily?.day === ask.day && listed(x, p)), who = [...new Set(posts.map((p) => p.author))].filter((u) => u !== x.me).sort((a, b) => Number(friends(x, x.me, b)) - Number(friends(x, x.me, a)));
    // Dias seguidos a responder, sem contar com hoje enquanto não se respondeu.
    const days = new Set(x.db.posts.by('author', x.me).filter((p) => p.daily && p.author === x.me && p.status === 'publicado').map((p) => p.daily!.day)), mine = days.has(ask.day); let row = 0; for (let k = mine ? 0 : 1; days.has(askOf(x.now - k * DAY).day); k++) row++;
    // Uma resposta por pessoa, os amigos primeiro, para se ler logo no cartão.
    const said = who.flatMap((u) => { const p = posts.filter((k) => k.author === u && k.text).sort((a, b) => b.at - a.at)[0]; return p ? [{ id: p.id, person: person(x, u), text: p.text.slice(0, 160) }] : []; }).slice(0, 2);
    return { ...ask, count: who.length, people: who.slice(0, 3).map((u) => person(x, u)), said, mine, row, past: Array.from({ length: 6 }, (_, k) => askOf(x.now - (k + 1) * DAY).text) };
  }),
  /** Pessoas e encontros de uma terra. Só usa a localidade que cada um escreveu no perfil. */
  getNear: read('people', obj({ city: opt(text(60)) }), (x, i) => {
    const city = i.city || x.db.users.get(x.me)?.city || '', key = fold(city).trim(), seen = x.db.users.all().filter((u) => u.id !== x.me && u.city && active(x, u) && !u.memorial && !blocked(x, x.me, u.id) && !minor(x, u)), all = new Map<string, { name: string; n: number }>();
    for (const u of seen) { const k = fold(u.city!).trim(), o = all.get(k); all.set(k, { name: o?.name ?? u.city!, n: (o?.n ?? 0) + 1 }); }
    return {
      city: all.get(key)?.name ?? city, places: [...all.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'pt')).slice(0, 12).map((p) => p.name),
      people: key ? seen.filter((u) => same(u.city, key)).map((u) => ({ ...person(x, u), mutual: mutuals(x, u.id).length })).sort((a, b) => Number(a.friendship === 'amigo') - Number(b.friendship === 'amigo') || b.mutual - a.mutual).slice(0, 20) : [],
      events: key ? x.db.events.all().filter((e) => !e.cancelled && endOf(e) >= x.now && seesEvent(x, e) && (fold(e.place).includes(key) || same(x.db.users.get(e.host)?.city, key))).sort((a, b) => a.at - b.at).slice(0, 6).map((e) => eventView(x, e)) : [],
      /** Amigos que vão cá estar, e a minha própria ida, seja a que terra for. */ trips: key ? tripsTo(x, key) : [], trip: tripOf(x, x.db.users.get(x.me)) ?? null, home: same(x.db.users.get(x.me)?.city, key),
    };
  }),
  /** O tempo na terra que está no perfil, ou noutra. Nunca se pergunta ao aparelho onde ele está. */
  getWeather: read('me', obj({ city: opt(text(60)) }), async (x, i) => {
    const city = i.city || x.db.users.get(x.me)?.city; if (!city || !x.env.weather) return null; limit(x, 'tempo', 60, 10 * MIN); return await x.env.weather(city, x.now) ?? null;
  }),
  /** Um olá sem palavras, entre amigos. Só se repete quando a outra pessoa responde ou passa meio dia. */
  wave: write('people', obj({ who: id, how: opt(one('abraco', 'saudades', 'cafe')) }), (x, i) => {
    const u = user(x, i.who); if (!friends(x, x.me, u.id)) ban('Só podes acenar a amigos.'); if (u.memorial) ban('Esta conta está em memória.'); limit(x, 'aceno', 40);
    const mine = x.db.edges.get(edgeId('aceno', x.me, u.id)), theirs = x.db.edges.get(edgeId('aceno', u.id, x.me)); if (mine && mine.at > x.now - 12 * HOUR && !(theirs && theirs.at > mine.at)) ban('Já acenaste. Espera que te respondam.');
    x.db.edges.put({ id: edgeId('aceno', x.me, u.id), kind: 'aceno', from: x.me, to: u.id, at: x.now });
    notify(x, u.id, 'aceno', { href: `/perfil/${need(x.db.users.get(x.me)).handle}`, key: x.me, ...(i.how && { text: WAVE[i.how] }) }); changed(x, [u.id], 'notices');
  }),
};
