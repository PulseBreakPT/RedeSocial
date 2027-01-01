// Jogos para mais de duas pessoas dentro de uma conversa: sueca, dominó, a palavra e «Quem sabe?».
// As mãos ficam no motor: cada pessoa só recebe as cartas dela e, das outras, quantas ainda têm.
import { dealDomino, dealSueca, fits, HOUSE, houseCard, houseTile, layTile, legalCards, luck, marks, playCard, ends, shuffle, suitOf, type Table, TRIES, WORDS } from './cartas';
import { canInteractMessage, canWrite, chatIds, enter, messageAudience, messageView, seat } from './chats';
import { ban, blocked, changed, need, person, quiet, read, write, type Ctx } from './ctx';
import { flags } from './palavras';
import { ASKED, ROUND } from './saberes';
import { Fault, id, int, obj, opt, text } from './schema';
import { DAY, fold, HOUR, MIN } from './text';
import type * as T from './types';

export const TABLES = ['sueca', 'domino', 'palavra', 'quem'] as const;
export const isTable = (k: T.GameKind): k is (typeof TABLES)[number] => (TABLES as readonly string[]).includes(k);
/** Ao fim de quanto tempo se pode pedir à casa que jogue por quem não aparece. */
const LATE = 12 * HOUR, /** Quem acabou de tentar a palavra dá a vez, mas só durante este tempo. */ BREATH = 2 * MIN;
export interface MesaView {
  phase: Table['phase']; seats: ({ person?: T.Person; n: number; team: number; turn: boolean; /** Saiu da conversa ou não joga há muito. */ away?: boolean } | null)[]; me?: number; hand: { id: number; ok: boolean }[]; canDeal: boolean;
  trick?: Table['trick']; last?: Table['last']; trump?: number; points?: [number, number]; tally?: [number, number]; result?: Table['hand'];
  line?: Table['line']; pile?: number; ends?: [number, number]; passed?: number[]; won?: number[]; shut?: boolean; /** No fim do dominó, as peças que sobraram a cada um. */ rest?: number[][];
}
export interface PalavraView { tries: { by: T.Person; word: string; marks: number[] }[]; answer?: string; won: boolean; /** Acabei de tentar: agora é de outra pessoa, até esta hora. */ wait?: number }
export interface QuemView { asks: { q: string; a: string[]; mine?: number; right?: number }[]; done: { person: T.Person; n: number }[]; finished: boolean }

const ids = (t: Table) => t.seats.filter((s): s is string => !!s && s !== HOUSE);
/** Abre a mesa. Numa conversa a dois começa logo: na sueca, as duas pessoas são parceiras contra a casa. */
export function openTable(x: Ctx, kind: (typeof TABLES)[number], other?: string): T.GameRow {
  const base = { kind, players: [x.me], turn: 0 as const, board: '' };
  if (kind === 'palavra') return { ...base, palavra: { word: WORDS[Math.floor(luck() * WORDS.length)]!, tries: [] } };
  if (kind === 'quem') return { ...base, quem: { asks: shuffle(ASKED.map((_, k) => k), luck).slice(0, ROUND).map((q) => ({ q, order: shuffle([0, 1, 2, 3], luck) })), said: {} } };
  const mesa: Table = { seats: kind === 'sueca' ? [x.me, null, null, null] : [x.me, null], phase: 'espera', turn: 0, hands: [], at: x.now }; if (!other) return { ...base, mesa };
  const seats = kind === 'sueca' ? [x.me, HOUSE, other, HOUSE] : [x.me, other]; return { ...base, players: [x.me, other], mesa: deal(x, kind, { ...mesa, seats }) };
}
const deal = (x: Ctx, kind: T.GameKind, t: Table): Table => advance(kind, { ...(kind === 'sueca' ? dealSueca(t) : dealDomino(t)), at: x.now });
/** A casa joga logo a seguir, sem fazer ninguém esperar. */
export function advance(kind: T.GameKind, t: Table): Table { let g = t; while (g.phase === 'joga' && g.seats[g.turn] === HOUSE) g = houseMove(kind, g); return g; }
const houseMove = (kind: T.GameKind, g: Table) => (kind === 'sueca' ? playCard(g, g.turn, houseCard(g, g.turn)) : layTile(g, g.turn, ...houseTile(g, g.turn)));

export function tableView(x: Ctx, g: T.GameRow, canPlay: boolean, chat?: T.ChatRow): Pick<T.GameView, 'mesa' | 'palavra' | 'quem'> & { over: boolean; mine: boolean } {
  if (g.palavra) {
    const { word, tries } = g.palavra, won = !!tries.at(-1) && fold(tries.at(-1)!.word) === fold(word), over = won || tries.length >= TRIES, last = tries.at(-1), wait = !over && last?.by === x.me && x.now < last.at + BREATH && chat && chatIds(x, chat).length > 1 ? last.at + BREATH : undefined;
    return { over, mine: canPlay && !over && !wait, palavra: { won, tries: tries.map((k) => ({ by: person(x, k.by), word: k.word, marks: marks(word, k.word) })), ...(over && { answer: word }), ...(wait && { wait }) } };
  }
  if (g.quem) {
    const mine = g.quem.said[x.me]?.picks ?? [], finished = mine.length >= ROUND, right = (k: number, p: number) => g.quem!.asks[k]!.order[p] === 0;
    return { over: false, mine: canPlay && !finished, quem: { finished, asks: g.quem.asks.slice(0, finished ? ROUND : mine.length + 1).map((k, n) => ({ q: ASKED[k.q]!.q, a: k.order.map((o) => ASKED[k.q]!.a[o]!), ...(n < mine.length && { mine: mine[n]!, right: k.order.indexOf(0) }) })), done: finished ? Object.entries(g.quem.said).filter(([u, s]) => s.picks.length >= ROUND && (u === x.me || !blocked(x, x.me, u))).sort((a, b) => a[1].at - b[1].at).map(([u, s]) => ({ person: person(x, u), n: s.picks.filter((p, k) => right(k, p)).length })) : [] } };
  }
  const t = g.mesa!, me = t.seats.indexOf(x.me), seated = me >= 0, mine = canPlay && seated && t.phase === 'joga' && t.turn === me, can = mine ? new Set(g.kind === 'sueca' ? legalCards(t, me) : t.hands[me]!.filter((k) => fits(t, k).length)) : new Set<number>(), over = t.phase === 'fim';
  return { over, mine, mesa: {
    phase: t.phase, canDeal: canPlay && seated && (t.phase === 'pausa' || (t.phase === 'espera' && (g.kind === 'sueca' || ids(t).length > 1))), ...(seated && { me }), hand: seated ? (t.hands[me] ?? []).map((k) => ({ id: k, ok: can.has(k) })) : [],
    seats: t.seats.map((s, n) => s === null ? null : { n: t.hands[n]?.length ?? 0, team: t.seats.length === 4 ? n % 2 : n, turn: t.phase === 'joga' && t.turn === n, ...(s !== HOUSE && { person: person(x, s) }), ...(chat && away(x, chat, t, n) && { away: true }) }),
    ...(t.trick && { trick: t.trick }), ...(t.last && { last: t.last }), ...(t.trump !== undefined && { trump: t.trump }), ...(t.points && { points: t.points }), ...(t.tally && { tally: t.tally }), ...(t.hand && { result: t.hand }), ...(t.won && { won: t.won }),
    ...(t.line?.length && { line: t.line, ends: ends(t), pile: t.pile!.length, passed: t.passed! }), ...(t.shut && { shut: true }), ...(over && g.kind === 'domino' && { rest: t.hands }),
  } };
}
const away = (x: Ctx, c: T.ChatRow, t: Table, n: number) => { const s = t.seats[n]; return !!s && s !== HOUSE && t.phase === 'joga' && (!seat(x, c, s) || (t.turn === n && t.at < x.now - LATE)); };

/** O que é preciso para mexer num jogo: estar na conversa, poder escrever nela e não jogar com quem se bloqueou. */
function at(x: Ctx, key: string) {
  const m = need(x.db.messages.get(key)), { c, m: s } = enter(x, m.chat), g = need(m.game, 'Este jogo já não existe.'); if (!isTable(g.kind)) ban('Este jogo joga-se de outra maneira.'); if (!canWrite(x, c, s) || !canInteractMessage(x, c, m, s) || g.players.some((u) => u !== x.me && blocked(x, x.me, u))) ban('Não podes jogar neste jogo.'); return { m, c, g };
}
function keep(x: Ctx, m: T.MessageRow, c: T.ChatRow, game: T.GameRow): T.Message { x.db.messages.patch(m.id, { game }); changed(x, messageAudience(x, c, x.me), 'chats'); return messageView(x, c, x.db.messages.get(m.id)!, x.db.chatMembers.by('chat', c.id)); }
function call(x: Ctx, c: T.ChatRow, m: T.MessageRow, who: string, words: string) { const v = x.db.users.get(who), o = x.db.chatMembers.get(`${c.id}:${who}`); if (who !== x.me && v && !blocked(x, x.me, v.id) && v.settings.avisos.mensagens && !quiet(x, v.settings) && !v.memorial && !((o?.muted ?? 0) > x.now)) x.env.push(v.id, { title: x.db.users.get(x.me)!.name, text: words, href: `/mensagens/${c.id}`, tag: m.id, group: 'mensagens' }); }
function moved(x: Ctx, m: T.MessageRow, c: T.ChatRow, g: T.GameRow, mesa: Table) { const t = { ...advance(g.kind, mesa), at: x.now }, out = keep(x, m, c, { ...g, mesa: t }); if (t.phase === 'joga') call(x, c, m, t.seats[t.turn]!, 'É a tua vez de jogar.'); else for (const u of ids(t)) call(x, c, m, u, t.phase === 'fim' ? 'O jogo acabou. Vê como ficou.' : 'A mão acabou. Dão-se as cartas outra vez?'); return out; }
const tableOf = (g: T.GameRow) => need(g.mesa, 'Este jogo não tem mesa.');

export const mesas = {
  /** Um jogo só, para a janela da mesa. */
  getTable: read('chats', obj({ id }), (x, i): T.Message => { const m = need(x.db.messages.get(i.id), 'Este jogo já não existe.'), { c, m: s } = enter(x, m.chat); if (!m.game || m.deleted || !canInteractMessage(x, c, m, s)) throw new Fault('Este jogo já não existe.', 'nada'); return messageView(x, c, m, x.db.chatMembers.by('chat', c.id)); }),
  /** Sentar-se num lugar livre, mudar de lugar ou, já sentado, levantar-se. Na sueca, quem fica à frente é o parceiro. */
  sitTable: write('chats', obj({ id, seat: int(0, 3) }), (x, i) => {
    const { m, c, g } = at(x, i.id), t = tableOf(g); if (t.phase !== 'espera') ban('O jogo já começou.'); let seats = [...t.seats]; const mine = seats.indexOf(x.me); if (g.kind === 'domino' && i.seat === seats.length && mine < 0 && seats.length < 4) seats.push(null);
    if (i.seat >= seats.length) throw new Fault('Esse lugar não existe.'); if (seats[i.seat] && seats[i.seat] !== x.me) throw new Fault('Esse lugar já tem dono.', 'conflito'); if (mine >= 0) seats[mine] = null; if (mine !== i.seat) seats[i.seat] = x.me; if (g.kind === 'domino') { seats = seats.filter(Boolean); while (seats.length < 2) seats.push(null); }
    const mesa = { ...t, seats }; return keep(x, m, c, { ...g, mesa, players: ids(mesa) });
  }),
  /** Dar as cartas. Na sueca, os lugares vazios ficam para a casa. */
  dealTable: write('chats', obj({ id }), (x, i) => {
    const { m, c, g } = at(x, i.id), t = tableOf(g); if (!t.seats.includes(x.me)) ban('Senta-te primeiro à mesa.'); if (t.phase !== 'espera' && t.phase !== 'pausa') ban('As cartas já estão dadas.'); const seats = g.kind === 'sueca' ? t.seats.map((s) => (s && (s === HOUSE || seat(x, c, s)) ? s : HOUSE)) : t.seats.filter(Boolean); if (seats.length < 2) ban('Falta pelo menos mais uma pessoa.');
    const mesa = deal(x, g.kind, { ...t, seats }); return moved(x, m, c, { ...g, players: ids(mesa) }, mesa);
  }),
  layTable: write('chats', obj({ id, card: int(0, 39), /** No dominó, a ponta: 0 à esquerda e 1 à direita. */ end: opt(int(0, 1)) }), (x, i) => {
    const { m, c, g } = at(x, i.id), t = tableOf(g), me = t.seats.indexOf(x.me); if (me < 0) ban('Este jogo já está completo.'); if (t.phase !== 'joga') ban('O jogo está parado. Falta dar as cartas.'); if (t.turn !== me) ban('Ainda não é a tua vez.'); if (!t.hands[me]!.includes(i.card)) throw new Fault('Já não tens essa.');
    if (g.kind === 'sueca') { if (!legalCards(t, me).includes(i.card)) ban(`Tens de assistir ao naipe de ${['copas', 'ouros', 'espadas', 'paus'][suitOf(t.trick![0]!.card)]!}.`); return moved(x, m, c, g, playCard(t, me, i.card)); }
    const can = fits(t, i.card), end = (i.end ?? can[0]) as 0 | 1 | undefined; if (end === undefined || !can.includes(end)) throw new Fault('Essa peça não cabe aí.'); return moved(x, m, c, g, layTile(t, me, i.card, end));
  }),
  /** A casa joga por quem não aparece há meio dia. Se a pessoa saiu da conversa, fica com o lugar dela. */
  houseTable: write('chats', obj({ id }), (x, i) => {
    const { m, c, g } = at(x, i.id), t = tableOf(g); if (!t.seats.includes(x.me)) ban('Isto é com quem está à mesa.'); const gone = t.seats.map((s, n) => (s && s !== HOUSE && away(x, c, t, n) && !seat(x, c, s) ? HOUSE : s)); if (gone.some((s, n) => s !== t.seats[n])) { const mesa = { ...t, seats: gone }; return moved(x, m, c, { ...g, players: ids(mesa) }, mesa); }
    if (t.phase !== 'joga' || !away(x, c, t, t.turn)) ban('Ainda há tempo. Espera mais um bocadinho.'); return moved(x, m, c, g, houseMove(g.kind, t));
  }),
  guessWord: write('chats', obj({ id, word: text(10, 5) }), (x, i) => {
    const { m, c, g } = at(x, i.id), p = need(g.palavra), now = tableView(x, g, true, c), word = i.word.trim().toLowerCase(); if (now.over) ban('Este jogo já acabou.'); if (now.palavra!.wait) ban('Agora é a vez de outra pessoa. Daqui a dois minutos podes tentar outra vez.');
    if (!/^[a-z]{5}$/.test(fold(word)) || !/[aeiou]/.test(fold(word))) throw new Fault('Escreve uma palavra com cinco letras.'); if (flags(word).length) throw new Fault('Experimenta outra palavra.'); if (p.tries.some((k) => fold(k.word) === fold(word))) throw new Fault('Essa já foi tentada.');
    const tries = [...p.tries, { by: x.me, word, at: x.now }], game = { ...g, players: [...new Set([...g.players, x.me])], palavra: { ...p, tries } }, out = keep(x, m, c, game); if (out.game!.over) for (const u of game.players) call(x, c, m, u, out.game!.palavra!.won ? 'Descobriram a palavra!' : 'A palavra fugiu. Vê qual era.'); return out;
  }),
  answerQuiz: write('chats', obj({ id, n: int(0, ROUND - 1), pick: int(0, 3) }), (x, i) => {
    const { m, c, g } = at(x, i.id), q = need(g.quem), mine = q.said[x.me]?.picks ?? []; if (i.n !== mine.length) throw new Fault('A essa já respondeste.', 'conflito'); if (m.at < x.now - 30 * DAY) ban('Este jogo já acabou.'); return keep(x, m, c, { ...g, players: [...new Set([...g.players, x.me])], quem: { ...q, said: { ...q.said, [x.me]: { picks: [...mine, i.pick], at: x.now } } } });
  }),
};
