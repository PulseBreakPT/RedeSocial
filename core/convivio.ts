// O que junta pessoas fora do feed: a pergunta que todos recebem no mesmo dia, quem vive na mesma terra e um aceno.
import { askFor } from './ask';
import { active, ban, blocked, changed, edgeId, friendIds, friends, limit, minor, need, notify, person, read, shows, visibleCity, user, write } from './ctx';
import { endOf, eventLocationVisible, eventView, seesEvent, tripOf, tripsTo } from './events';
import { likesOf, mutuals } from './people';
import { answered, listed, topicsOf } from './posts';
import { bool, id, none, obj, one, opt, text } from './schema';
import { DAY, fold, HOUR, MIN } from './text';
import { kmApart, townOf } from './vizinhas';

/** Compara localidades sem ligar a acentos nem a maiúsculas. */
const same = (a: string | undefined, b: string) => !!a && (fold(a).trim() === b || (!!townOf(a) && townOf(a) === townOf(b)));
/** Até onde se vai sem ser uma viagem. */
const CLOSE = 35;

/** E quando é a resposta a outro. */
const BACK = { abraco: 'Também te manda um abraço.', saudades: 'Também já tem saudades tuas.', cafe: 'Vai um café?' } as const;
/** O que um aceno pode querer dizer, para além de olá. */
const WAVE = { abraco: 'Manda-te um abraço.', saudades: 'Tem saudades tuas.', cafe: 'Vai um café?' } as const;

export const convivio = {
  getDaily: read('posts', none, (x) => {
    const { by, ...ask } = askFor(x, x.now), posts = x.db.posts.all().filter((p) => p.daily?.day === ask.day && listed(x, p)), likes = likesOf(x), mine = answered(x, ask.day), pass = x.db.hides.has(`${x.me}:pergunta:${ask.day}`);
    // Primeiro os amigos; depois, quem costuma falar em público do mesmo que eu: é com essas pessoas que a conversa pega.
    const common = new Map<string, string | undefined>(); for (const u of new Set(posts.map((p) => p.author))) if (u !== x.me) common.set(u, likes.size ? x.db.posts.by('author', u).filter((p) => p.author === u && p.audience === 'publico' && !p.group && p.at > x.now - 90 * DAY && listed(x, p)).flatMap((p) => topicsOf(p.text)).find((k) => likes.has(k)) : undefined);
    const who = [...common.keys()].sort((a, b) => Number(friends(x, x.me, b)) - Number(friends(x, x.me, a)) || Number(!!common.get(b)) - Number(!!common.get(a)));
    // Uma resposta por pessoa, os amigos primeiro, para se ler logo no cartão.
    const said = !mine ? [] : who.flatMap((u) => { const p = posts.filter((k) => k.author === u && k.text).sort((a, b) => b.at - a.at)[0]; return p ? [{ id: p.id, person: person(x, u), text: p.text.slice(0, 160), ...(!friends(x, x.me, u) && common.get(u) && { common: common.get(u) }) }] : []; }).slice(0, 2);
    const from = by && x.db.users.get(by);
    return { ...ask, /** Quem a propôs. */ ...(from && active(x, from) && !from.memorial && !minor(x, from) && !blocked(x, x.me, from.id) && { by: person(x, from.id) }), count: who.length, people: who.slice(0, 3).map((u) => person(x, u)), said, mine, /** Hoje disse que passava. */ pass, /** O que os amigos perguntaram hoje e ainda espera por mim. */ asks: friendIds(x, x.me).flatMap((u) => x.db.asks.by('user', u)).filter((q) => q.scope === 'amigos' && q.at > x.now - DAY && !x.db.posts.by('asked', q.id).some((p) => p.author === x.me)).sort((a, b) => b.at - a.at).slice(0, 2).map((q) => ({ id: q.id, text: q.text, by: person(x, q.user) })), past: Array.from({ length: 28 }, (_, k) => askFor(x, x.now - (k + 1) * DAY).text) };
  }),
  /** Hoje passo: o cartão recolhe-se até amanhã, sem se dizer nada a ninguém. */
  passDaily: write('posts', obj({ on: bool }), (x, i) => { const d = askFor(x, x.now).day, k = `${x.me}:pergunta:${d}`; for (const h of x.db.hides.by('user', x.me)) if (h.id.startsWith(`${x.me}:pergunta:`) && h.id !== k) x.db.hides.del(h.id); if (i.on) x.db.hides.put({ id: k, user: x.me, target: d, at: x.now }); else x.db.hides.del(k); changed(x, [x.me], 'posts'); }, true),
  /** Pessoas e encontros de uma terra. Só usa a localidade que cada um escreveu no perfil. */
  getNear: read('people', obj({ city: opt(text(60)) }), (x, i) => {
    const city = i.city || x.db.users.get(x.me)?.city || '', key = fold(city).trim(), seen = x.db.users.all().filter((u) => u.id !== x.me && u.city && active(x, u) && !u.memorial && !blocked(x, x.me, u.id) && !minor(x, u) && shows(x,u,'cidade')), all = new Map<string, { name: string; n: number }>();
    for (const u of seen) { const k = fold(u.city!).trim(), o = all.get(k); all.set(k, { name: o?.name ?? u.city!, n: (o?.n ?? 0) + 1 }); }
    // As terras vizinhas onde há gente, da mais perto para a mais longe: numa terra pequena, o convívio está muitas vezes na do lado.
    const here = townOf(city), by = new Map<string, { name: string; km: number; n: number }>(); if (here) for (const u of seen) { const k = townOf(u.city!); if (!k || k === here) continue; const km = Math.round(kmApart(here, k)); if (km > CLOSE) continue; const o = by.get(k.name); by.set(k.name, { name: k.name, km, n: (o?.n ?? 0) + 1 }); }
    const around = [...by.values()].sort((a, b) => a.km - b.km || b.n - a.n).slice(0, 8);
    return {
      around, city: all.get(key)?.name ?? city, places: [...all.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'pt')).slice(0, 12).map((p) => p.name),
      people: key ? seen.filter((u) => same(u.city, key)).map((u) => ({ ...person(x, u), mutual: mutuals(x, u.id).length })).sort((a, b) => Number(a.friendship === 'amigo') - Number(b.friendship === 'amigo') || b.mutual - a.mutual).slice(0, 20) : [],
      events: key ? x.db.events.all().filter((e) => !e.cancelled && endOf(e) >= x.now && seesEvent(x, e) && ((eventLocationVisible(x,e)&&fold(e.place).includes(key)) || same(visibleCity(x,e.host), key))).sort((a, b) => a.at - b.at).slice(0, 6).map((e) => eventView(x, e)) : [],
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
    const mine = x.db.edges.get(edgeId('aceno', x.me, u.id)), theirs = x.db.edges.get(edgeId('aceno', u.id, x.me)); if (mine && mine.at > x.now - 12 * HOUR && !(theirs && theirs.at > mine.at)) ban('Já acenaste. Agora é esperar que te respondam.');
    const back = !!theirs && theirs.at > x.now - 7 * DAY && !(mine && mine.at > theirs.at);
    x.db.edges.put({ id: edgeId('aceno', x.me, u.id), kind: 'aceno', from: x.me, to: u.id, at: x.now });
    notify(x, u.id, 'aceno', { href: `/perfil/${need(x.db.users.get(x.me)).handle}`, key: x.me, ...((i.how || back) && { text: i.how ? (back ? BACK : WAVE)[i.how] : 'Acenou-te de volta.' }) }); changed(x, [u.id], 'notices');
  }),
};
