// À mesa, cada pessoa inventada senta-se e joga quando é a vez dela, com a cabeça que a casa tem.
import { as, type Ctx } from '../ctx';
import { isTable } from '../board';
import { HOUSE, houseCard, houseTile, marks, WORDS } from '../cartas';
import { chatIds } from '../chats';
import { call } from '../motor';
import { ROUND } from '../saberes';
import type { Message } from '../types';
import { setSeated } from './bots';

const PLAYS = ['startGame', 'sitTable', 'dealTable', 'layTable', 'houseTable', 'guessWord', 'answerQuiz'], pick = <V>(l: V[]) => l[Math.floor(Math.random() * l.length)]!;
export function seatFriends(x: Ctx, name: string, out: unknown): boolean {
  if (!PLAYS.includes(name)) return false; const d = x.db, demo = (u: string) => !!d.users.get(u)?.demo, key = (out as Message).id, m = d.messages.get(key), g = m?.game, c = m && d.chats.get(m.chat); if (!g || !c || !isTable(g.kind)) return name !== 'startGame';
  const here = chatIds(x, c).filter(demo), soon = (ms: number, who: string, run: () => [string, Record<string, unknown>] | undefined, then?: () => void) => x.env.after(ms, () => { const k = run(); if (k) void call({ ...as(x, who), now: Date.now() }, k[0], { id: key, ...k[1] }).then(() => then?.(), () => {}); });
  const turn = (): void => { const now = d.messages.get(key)?.game, t = now?.mesa, who = t?.phase === 'joga' ? t.seats[t.turn] : undefined; if (!now || !who || who === HOUSE || !demo(who)) return; soon(1300 + Math.random() * 900, who, () => { const k = d.messages.get(key)?.game?.mesa; if (k?.phase !== 'joga' || k.seats[k.turn] !== who) return; if (now.kind === 'sueca') return ['layTable', { card: houseCard(k, k.turn) }]; const [card, end] = houseTile(k, k.turn); return ['layTable', { card, end }]; }, turn); };
  if (g.mesa?.phase === 'espera' && name === 'startGame') here.slice(0, g.kind === 'sueca' ? 3 : 2).forEach((w, n) => soon(1600 + n * 1500, w, () => { const t = d.messages.get(key)?.game?.mesa; if (t?.phase !== 'espera' || t.seats.includes(w)) return; const free = t.seats.indexOf(null); return ['sitTable', { seat: free < 0 ? t.seats.length : free }]; }));
  if (g.mesa) turn();
  if (g.palavra && name === 'guessWord' && here[0]) soon(3200, pick(here), () => { const p = d.messages.get(key)?.game?.palavra; if (!p) return; const fit = WORDS.filter((w) => p.tries.every((k) => marks(w, k.word).join() === marks(p.word, k.word).join())); return fit.length ? ['guessWord', { word: pick(fit) }] : undefined; });
  if (g.quem && name === 'startGame') here.slice(0, 3).forEach((w, n) => { const go = (k: number): void => { if (k < ROUND) soon(2500 + n * 900, w, () => ['answerQuiz', { n: k, pick: Math.random() < 0.6 ? g.quem!.asks[k]!.order.indexOf(0) : Math.floor(Math.random() * 4) }], () => go(k + 1)); }; go(0); });
  return true;
}
setSeated(seatFriends);
