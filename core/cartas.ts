// As regras da sueca e do dominó. Sem estado nem dados, como o tabuleiro: quem falta à mesa é substituído pela casa, que joga pelas mesmas regras e só olha para o que é dela.
export const HOUSE = 'casa';
/** As cartas vão de 0 a 39: dez por naipe, da mais fraca para a mais forte (2 3 4 5 6 D V R 7 A). */
export const SUITS = ['copas', 'ouros', 'espadas', 'paus'] as const, RANKS = ['2', '3', '4', '5', '6', 'D', 'V', 'R', '7', 'A'] as const, WORTH = [0, 0, 0, 0, 0, 2, 3, 4, 10, 11] as const;
export const suitOf = (k: number) => Math.floor(k / 10), worth = (k: number) => WORTH[k % 10]!;
/** As 28 peças do dominó. */
export const TILES = Array.from({ length: 7 }, (_, a) => Array.from({ length: a + 1 }, (_x, b) => [a, b] as [number, number])).flat(), pips = (k: number) => TILES[k]![0] + TILES[k]![1];
/** Quem chega às quatro partidas ganha o jogo de sueca. */
export const ROUNDS = 4;

export interface Table {
  /** Uma pessoa, a casa ou um lugar livre. */ seats: (string | null)[]; phase: 'espera' | 'joga' | 'pausa' | 'fim'; turn: number; hands: number[][]; /** Quando se jogou pela última vez. */ at: number;
  // sueca
  trick?: { seat: number; card: number }[]; /** A última vaza, e quem a levou. */ last?: { cards: { seat: number; card: number }[]; won: number }; /** A carta virada, que diz o trunfo. */ trump?: number; dealer?: number; points?: [number, number]; /** Partidas ganhas. */ tally?: [number, number]; /** Quantas valeu a mão que acabou, e para quem. Sem dono, empatou. */ hand?: { team?: 0 | 1; n: number };
  // dominó
  line?: { t: [number, number]; seat: number }[]; pile?: number[]; /** Quem passou desde a última peça. */ passed?: number[]; /** Lugares de quem ganhou. */ won?: number[]; shut?: boolean;
}
/** Baralha. `upTo(n)` dá um número inteiro de 0 a n - 1. */
export const shuffle = <V,>(l: V[], upTo: (n: number) => number): V[] => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const k = upTo(i + 1); [a[i], a[k]] = [a[k]!, a[i]!]; } return a; };
/** Um número que ninguém consegue prever: quem visse a sequência sabia as cartas dos outros. Tira só os bits precisos e, se passar do limite, tira outra vez: todas as cartas têm a mesma sorte. */
export const luck = (n: number): number => { let mask = 1; while (mask < n - 1) mask = mask * 2 + 1; for (;;) { const v = crypto.getRandomValues(new Uint32Array(1))[0]! & mask; if (v < n) return v; } };
/** O lugar a seguir; depois do último volta ao primeiro. */
const after = (n: number, seats: number) => (n + 1 < seats ? n + 1 : 0), next = (g: Table, n = g.turn) => after(n, g.seats.length);

// ---------- sueca ----------
/** Dá dez cartas a cada lugar. O trunfo é a última carta de quem deu, e começa o lugar a seguir. */
export function dealSueca(g: Table, rnd = luck): Table {
  const deck = shuffle(Array.from({ length: 40 }, (_, k) => k), rnd), dealer = g.dealer === undefined ? rnd(4) : after(g.dealer, 4), hands = [0, 1, 2, 3].map((s) => deck.slice(s * 10, s * 10 + 10)), trump = hands[dealer]![9]!;
  const { last: _l, hand: _h, ...rest } = g; return { ...rest, phase: 'joga', dealer, trump, turn: after(dealer, 4), hands: hands.map((h) => sortHand(h, suitOf(trump))), trick: [], points: [0, 0], tally: g.tally ?? [0, 0] };
}
/** Naipes alternados por cor e o trunfo no fim, para se ler a mão de relance. */
const sortHand = (h: number[], trump: number) => { const order = [0, 2, 1, 3].filter((s) => s !== trump).concat(trump); return [...h].sort((a, b) => order.indexOf(suitOf(a)) - order.indexOf(suitOf(b)) || b - a); };
/** O que se pode jogar: quem tem do naipe de saída é obrigado a assistir. */
export function legalCards(g: Table, seat: number): number[] { const h = g.hands[seat]!, led = g.trick?.[0]; if (!led) return h; const same = h.filter((k) => suitOf(k) === suitOf(led.card)); return same.length ? same : h; }
const beatsCard = (a: number, b: number, trump: number) => (suitOf(a) === suitOf(b) ? a > b : suitOf(a) === trump);
export const winning = (trick: { seat: number; card: number }[], trump: number) => trick.reduce((w, k) => (beatsCard(k.card, w.card, trump) ? k : w));
export function playCard(g: Table, seat: number, card: number): Table {
  const hands = g.hands.map((h, s) => (s === seat ? h.filter((k) => k !== card) : h)), trick = [...g.trick!, { seat, card }]; if (trick.length < 4) return { ...g, hands, trick, turn: next(g) };
  const won = winning(trick, suitOf(g.trump!)).seat, points: [number, number] = [...g.points!]; points[won % 2]! += trick.reduce((n, k) => n + worth(k.card), 0); const after: Table = { ...g, hands, trick: [], last: { cards: trick, won }, points, turn: won }; if (hands.some((h) => h.length)) return after;
  // Mais de 60 ganha uma partida, com 91 são duas e com as vazas todas são quatro. A 60 iguais, ninguém leva.
  const team = points[0] === points[1] ? undefined : points[0] > points[1] ? 0 : 1, best = Math.max(...points), n = team === undefined ? 0 : best === 120 ? 4 : best > 90 ? 2 : 1, tally: [number, number] = [...g.tally!]; if (team !== undefined) tally[team] += n; const end = tally.some((k) => k >= ROUNDS);
  return { ...after, tally, hand: { n, ...(team !== undefined && { team }) }, phase: end ? 'fim' : 'pausa', ...(end && { won: team ? [1, 3] : [0, 2] }) };
}
/** Como a casa joga: cede pontos ao parceiro que está a ganhar, corta quando a vaza vale a pena e, no resto, larga a carta que menos falta faz. */
export function houseCard(g: Table, seat: number): number {
  const can = legalCards(g, seat), trump = suitOf(g.trump!), cheap = (l: number[]) => [...l].sort((a, b) => Number(suitOf(a) === trump) - Number(suitOf(b) === trump) || worth(a) - worth(b) || a - b)[0]!, trick = g.trick!;
  if (!trick.length) { const aces = can.filter((k) => k % 10 === 9 && suitOf(k) !== trump); return aces[0] ?? cheap(can); }
  const top = winning(trick, trump), pal = top.seat % 2 === seat % 2, last = trick.length === 3, pot = trick.reduce((n, k) => n + worth(k.card), 0), win = can.filter((k) => beatsCard(k, top.card, trump));
  if (pal && (last || top.card % 10 === 9 || suitOf(top.card) === trump)) { const fat = can.filter((k) => suitOf(k) !== trump).sort((a, b) => worth(b) - worth(a)); return fat[0] ?? cheap(can); } if (pal) return cheap(can);
  if (win.length) { const plain = win.filter((k) => suitOf(k) !== trump); if (last && plain.length) return plain.sort((a, b) => worth(b) - worth(a))[0]!; if (plain.some((k) => k % 10 === 9)) return plain.find((k) => k % 10 === 9)!; if (pot >= (last ? 3 : 10) || suitOf(top.card) === trump && pot > 9) return [...win].sort((a, b) => Number(suitOf(a) === trump) - Number(suitOf(b) === trump) || a - b)[0]!; }
  return cheap(can);
}

// ---------- dominó ----------
/** Sete peças a cada um. Sai com a maior dobrada que houver ou, sem dobradas, com a peça mais alta. */
export function dealDomino(g: Table, rnd = luck): Table {
  const n = g.seats.length, all = shuffle(TILES.map((_, k) => k), rnd), hands = Array.from({ length: n }, (_, s) => all.slice(s * 7, s * 7 + 7).sort((a, b) => pips(b) - pips(a))), rank = (k: number) => (TILES[k]![0] === TILES[k]![1] ? 100 + TILES[k]![0] : pips(k)), first = hands.flat().sort((a, b) => rank(b) - rank(a))[0]!, turn = hands.findIndex((h) => h.includes(first));
  const { won: _w, shut: _s, ...rest } = g; return layTile({ ...rest, phase: 'joga', hands, pile: all.slice(n * 7), line: [], passed: [], turn }, turn, first, 0);
}
export const ends = (g: Table): [number, number] => [g.line![0]!.t[0], g.line!.at(-1)!.t[1]];
/** Em que pontas cabe uma peça: 0 é a da esquerda e 1 a da direita. */
export function fits(g: Table, tile: number): (0 | 1)[] { if (!g.line!.length) return [0]; const [a, b] = TILES[tile]!, [l, r] = ends(g); return [...(a === l || b === l ? [0 as const] : []), ...(a === r || b === r ? [1 as const] : [])]; }
const handPips = (h: number[]) => h.reduce((n, k) => n + pips(k), 0);
export function layTile(g: Table, seat: number, tile: number, end: 0 | 1): Table {
  const [a, b] = TILES[tile]!, line = [...g.line!]; if (!line.length) line.push({ t: [a, b], seat }); else { const e = ends(g)[end]!; if (end) line.push({ t: a === e ? [a, b] : [b, a], seat }); else line.unshift({ t: b === e ? [a, b] : [b, a], seat }); }
  const hands = g.hands.map((h, s) => (s === seat ? h.filter((k) => k !== tile) : h)), four = g.seats.length === 4, after: Table = { ...g, line, hands, passed: [], turn: next(g, seat) }; if (!hands[seat]!.length) return { ...after, phase: 'fim', won: four ? [seat % 2, seat % 2 + 2] : [seat] };
  return settle(after);
}
/** Quem não tem onde jogar vai ao monte até poder e, com o monte vazio, passa. Se ninguém puder, a mesa fecha e ganha quem tiver menos pintas. */
function settle(g: Table): Table {
  let k = g; for (let n = 0; n < k.seats.length; n++) {
    let hand = k.hands[k.turn]!, pile = k.pile!; while (!hand.some((t) => fits(k, t).length) && pile.length) { hand = [...hand, pile[0]!]; pile = pile.slice(1); } const turn = k.turn; k = { ...k, pile, hands: k.hands.map((h, s) => (s === turn ? hand : h)) };
    if (hand.some((t) => fits(k, t).length)) return k; k = { ...k, passed: [...k.passed!, k.turn], turn: next(k) };
  }
  const four = k.seats.length === 4, sum = k.hands.map(handPips), side = four ? [sum[0]! + sum[2]!, sum[1]! + sum[3]!] : sum, low = Math.min(...side); return { ...k, phase: 'fim', shut: true, won: side.flatMap((n, s) => (n === low ? four ? [s, s + 2] : [s] : [])) };
}
export function houseTile(g: Table, seat: number): [number, 0 | 1] { const can = g.hands[seat]!.filter((k) => fits(g, k).length).sort((a, b) => Number(TILES[b]![0] === TILES[b]![1]) - Number(TILES[a]![0] === TILES[a]![1]) || pips(b) - pips(a)); return [can[0]!, fits(g, can[0]!)[0]!]; }

// ---------- a palavra ----------
/** Cinco letras, sem acentos. Escolhidas por serem do dia a dia e não poderem magoar ninguém. */
export const WORDS = 'abril agora ajuda aldeia alegre amigo andar areia arroz artes assar avião azeite bairro baile banco barco beijo bolha bolsa bravo brisa broas calor caldo calma campo canto carta casal cesto chave cheio chuva claro cobre comer copos coral corda couve danca dedos disco doces domar duplo época erros fadas falar farol feira festa filme fogão folar fonte forno fruta gaita galos ganso gaiola gosto grelo gruta horta humor idade ilhas irmão jantar janela jogar jovem largo lareira laços leite letra licor limão linho lírio livro lojas lugar maçãs manta marés massa menta mesas milho moeda molho monte música nadar natal navio neves noite norte nozes ondas ouvir padre palco palma papel pedra peixe pente perto piano pinho pinta piões poema ponte porta porto praça praia prato prima provar queijo quinta raízes ramos rampa redes remar ribeiro risos ritmo rolha romãs rosas roupa rumos sabor sacos salsa santo sarau selos senha serra sinos sofá sonho sopas sorte subir sueca surfe tacho talha tarde tasca tempo tenda terra tinta tocar tomar torre trigo tripa turma unido vagar varal velas vento verão verde vespa viola vinho vista vozes zebra'.split(' ').filter((w) => [...w].length === 5);
export const TRIES = 6;
const bare = (w: string) => w.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** 2 é no sítio, 1 existe mas noutro sítio, 0 não há. Uma letra repetida só conta as vezes que aparece. */
export function marks(word: string, said: string): (0 | 1 | 2)[] { const w = [...bare(word)], s = [...bare(said)], out = s.map((k, i) => (w[i] === k ? 2 : 0)) as (0 | 1 | 2)[], left = w.filter((_, i) => out[i] !== 2); s.forEach((k, i) => { if (out[i]) return; const at = left.indexOf(k); if (at >= 0) { out[i] = 1; left.splice(at, 1); } }); return out; }
