import { describe, expect, it } from 'vitest';
import { dealDomino, dealSueca, fits, HOUSE, houseCard, houseTile, layTile, legalCards, luck, marks, pips, playCard, suitOf, type Table, TILES, winning, WORDS, worth } from './cartas';
import { world } from './mundo';
import { ASKED } from './saberes';

const bare = (seats: (string | null)[]): Table => ({ seats, phase: 'espera', turn: 0, hands: [], at: 0 }), rnd = (n: number) => (upTo: number) => { n = (n * 1103515245 + 12345) % 2147483648; return Math.floor((n / 2147483648) * upTo); };
const talk = async (w: ReturnType<typeof world>, who: string[]) => { for (const u of who) await w.befriend('ana', u); if (who.length < 2) return (await w.as('ana', 'openChat', { who: who[0]! })).id; const { id } = await w.as('ana', 'createChat', { name: 'Turma', people: who }); for (const u of who) await w.as(u, 'answerGroupChat', { id, on: true }); return id; };

describe('sueca', () => {
  it('em 300 mãos a casa nunca renuncia, as vazas somam sempre 120 e as partidas batem certo', () => {
    for (let n = 1; n <= 300; n++) {
      let g = dealSueca(bare([HOUSE, HOUSE, HOUSE, HOUSE]), rnd(n)); expect(new Set(g.hands.flat()).size).toBe(40); expect(g.hands[g.dealer!]).toContain(g.trump); let moves = 0;
      while (g.phase === 'joga') { const card = houseCard(g, g.turn), led = g.trick![0]; expect(legalCards(g, g.turn)).toContain(card); if (led && g.hands[g.turn]!.some((k) => suitOf(k) === suitOf(led.card))) expect(suitOf(card)).toBe(suitOf(led.card)); g = playCard(g, g.turn, card); moves++; }
      expect(moves).toBe(40); const [a, b] = g.points!; expect(a + b).toBe(120); expect(g.hand!.n).toBe(a === b ? 0 : Math.max(a, b) === 120 ? 4 : Math.max(a, b) > 90 ? 2 : 1); if (a !== b) expect(g.hand!.team).toBe(a > b ? 0 : 1);
    }
  });
  it('o trunfo corta, o sete vale mais do que o rei e manda o naipe de saída', () => {
    // Copas 2 a A são 0 a 9; ouros, 10 a 19.
    expect(winning([{ seat: 0, card: 7 }, { seat: 1, card: 8 }, { seat: 2, card: 19 }], 2).seat).toBe(1); expect(winning([{ seat: 0, card: 9 }, { seat: 1, card: 10 }], 1).seat).toBe(1); expect([8, 9, 7].map(worth)).toEqual([10, 11, 4]);
  });
  it('a dois joga-se em parceria contra a casa e ninguém vê as cartas dos outros', async () => {
    const w = world(), chat = await talk(w, ['rui']), m = await w.as('ana', 'startGame', { chat, kind: 'sueca' }); let guard = 0;
    for (const u of ['ana', 'rui']) { const v = (await w.as(u, 'getTable', { id: m.id })).game!; expect(v.mesa!.hand.length).toBeGreaterThan(8); expect(v.mesa!.seats.map((s) => !!s!.person)).toEqual([true, false, true, false]); expect(JSON.stringify(v)).not.toContain('"hands"'); expect(JSON.stringify(v)).not.toContain('"deck"'); }
    await expect(w.as('eva', 'getTable', { id: m.id })).rejects.toThrow();
    for (;;) { const t = w.db.messages.get(m.id)!.game!.mesa!; if (t.phase !== 'joga' || guard++ > 60) break; const u = t.seats[t.turn]!, v = (await w.as(u, 'getTable', { id: m.id })).game!, no = v.mesa!.hand.find((k) => !k.ok), yes = v.mesa!.hand.find((k) => k.ok)!; expect(v.mine).toBe(true); if (no) await expect(w.as(u, 'layTable', { id: m.id, card: no.id })).rejects.toThrow(/assistir/); await w.as(u, 'layTable', { id: m.id, card: yes.id }); }
    const end = (await w.as('ana', 'getTable', { id: m.id })).game!.mesa!; expect(end.points![0] + end.points![1]).toBe(120); expect(['pausa', 'fim']).toContain(end.phase); if (end.phase === 'pausa') { await w.as('rui', 'dealTable', { id: m.id }); expect((await w.as('ana', 'getTable', { id: m.id })).game!.mesa!.phase).toBe('joga'); }
  });
  it('num grupo escolhe-se o lugar e a casa ocupa os que faltam', async () => {
    const w = world(), chat = await talk(w, ['rui', 'eva']), m = await w.as('ana', 'startGame', { chat, kind: 'sueca' }); await expect(w.as('rui', 'sitTable', { id: m.id, seat: 0 })).rejects.toThrow(/já tem dono/); await w.as('rui', 'sitTable', { id: m.id, seat: 1 }); await w.as('rui', 'sitTable', { id: m.id, seat: 2 });
    expect((await w.as('eva', 'getTable', { id: m.id })).game!.mesa!.seats.map((s) => s?.person?.id)).toEqual(['ana', undefined, 'rui', undefined]); await expect(w.as('eva', 'dealTable', { id: m.id })).rejects.toThrow(/Senta-te/); await w.as('ana', 'dealTable', { id: m.id }); expect(w.db.messages.get(m.id)!.game!.mesa!.seats).toEqual(['ana', HOUSE, 'rui', HOUSE]); await expect(w.as('eva', 'sitTable', { id: m.id, seat: 3 })).rejects.toThrow(/já começou/); expect((await w.as('eva', 'getTable', { id: m.id })).game!.mesa!.hand).toEqual([]);
  });
  it('a casa só joga por alguém ao fim de meio dia, e fica com o lugar de quem saiu', async () => {
    const w = world(), chat = await talk(w, ['rui', 'eva']), m = await w.as('ana', 'startGame', { chat, kind: 'domino' }); for (const u of ['rui', 'eva']) await w.as(u, 'sitTable', { id: m.id, seat: (await w.as(u, 'getTable', { id: m.id })).game!.mesa!.seats.findIndex((s) => !s) < 0 ? 2 : 1 }); await w.as('ana', 'dealTable', { id: m.id });
    await expect(w.as('ana', 'houseTable', { id: m.id })).rejects.toThrow(/Ainda há tempo/); const n = () => w.db.messages.get(m.id)!.game!.mesa!.line!.length, before = n(); w.pass(13 * 36e5); await w.as('ana', 'houseTable', { id: m.id }); expect(n()).toBe(before + 1);
    if (w.db.messages.get(m.id)!.game!.mesa!.phase === 'joga') { await w.as('eva', 'leaveChat', { id: chat }); await w.as('ana', 'houseTable', { id: m.id }); expect(w.db.messages.get(m.id)!.game!.mesa!.seats).toContain(HOUSE); }
  });
});
describe('dominó', () => {
  it('em 300 jogos a dois, três e quatro as peças encaixam sempre e o jogo acaba com quem devia ganhar', () => {
    expect(TILES).toHaveLength(28); for (let n = 1; n <= 300; n++) {
      const many = 2 + (n % 3); let g = dealDomino(bare(Array(many).fill(HOUSE) as string[]), rnd(n)), guard = 0; expect(g.line).toHaveLength(1);
      while (g.phase === 'joga') { const [k, end] = houseTile(g, g.turn); expect(fits(g, k)).toContain(end); g = layTile(g, g.turn, k, end); expect(++guard).toBeLessThan(40); } for (let i = 1; i < g.line!.length; i++) expect(g.line![i]!.t[0]).toBe(g.line![i - 1]!.t[1]);
      expect(g.line!.length + g.pile!.length + g.hands.flat().length).toBe(28); if (!g.shut) expect(g.won!.some((s) => !g.hands[s]!.length)).toBe(true); else if (many < 4) { const sum = g.hands.map((h) => h.reduce((t, k) => t + pips(k), 0)); expect(g.won!.every((s) => sum[s] === Math.min(...sum))).toBe(true); }
    }
  });
});
describe('a palavra e quem sabe', () => {
  it('as letras repetidas só contam as vezes que existem', () => { expect(marks('queijo', 'quente')).toHaveLength(6); expect(marks('porto', 'porta')).toEqual([2, 2, 2, 2, 0]); expect(marks('sonho', 'ossos')).toEqual([1, 1, 0, 1, 0]); expect(marks('maçãs', 'macas')).toEqual([2, 2, 2, 2, 2]); });
  it('todas as palavras têm cinco letras e não se repetem', () => { expect(WORDS.length).toBeGreaterThan(150); expect(new Set(WORDS).size).toBe(WORDS.length); });
  it('tenta-se em conjunto, à vez, e a palavra só se lê no fim', async () => {
    const w = world(), chat = await talk(w, ['rui']), m = await w.as('ana', 'startGame', { chat, kind: 'palavra' }), word = w.db.messages.get(m.id)!.game!.palavra!.word, other = WORDS.find((k) => k !== word)!; expect(JSON.stringify(m.game)).not.toContain(word);
    await w.as('ana', 'guessWord', { id: m.id, word: other }); await expect(w.as('ana', 'guessWord', { id: m.id, word })).rejects.toThrow(/outra pessoa/); await expect(w.as('rui', 'guessWord', { id: m.id, word: other })).rejects.toThrow(/já foi tentada/); await expect(w.as('rui', 'guessWord', { id: m.id, word: 'xx1xx' })).rejects.toThrow(/cinco letras/);
    expect((await w.as('rui', 'guessWord', { id: m.id, word })).game).toMatchObject({ over: true, palavra: { won: true, answer: word } });
  });
  it('cada pessoa responde ao seu ritmo e só no fim vê como correu aos outros', async () => {
    const w = world(), chat = await talk(w, ['rui', 'eva']), m = await w.as('ana', 'startGame', { chat, kind: 'quem' }), asks = w.db.messages.get(m.id)!.game!.quem!.asks; expect(m.game!.quem!.asks).toHaveLength(1); expect(m.game!.quem!.asks[0]!.right).toBeUndefined();
    for (let n = 0; n < 5; n++) await w.as('ana', 'answerQuiz', { id: m.id, n, pick: asks[n]!.order.indexOf(0) }); expect((await w.as('ana', 'getTable', { id: m.id })).game!.quem!.done).toMatchObject([{ person: { id: 'ana' }, n: 5 }]); expect((await w.as('rui', 'getTable', { id: m.id })).game!.quem!.done).toEqual([]); await expect(w.as('ana', 'answerQuiz', { id: m.id, n: 0, pick: 1 })).rejects.toThrow(/já respondeste/);
  });
  it('as perguntas têm quatro respostas diferentes e não se repetem', () => { expect(ASKED.length).toBeGreaterThan(50); expect(new Set(ASKED.map((k) => k.q)).size).toBe(ASKED.length); for (const k of ASKED) expect(new Set(k.a).size, k.q).toBe(4); });
});

describe('sorte', () => {
  it('dá todos os números com a mesma frequência e nunca sai do limite', () => {
    for (const n of [1, 2, 3, 7, 28, 40]) { const seen = Array(n).fill(0) as number[]; for (let k = 0; k < n * 400; k++) seen[luck(n)]!++; expect(seen).toHaveLength(n); expect(Math.min(...seen)).toBeGreaterThan(280); expect(Math.max(...seen)).toBeLessThan(530); }
  });
});
