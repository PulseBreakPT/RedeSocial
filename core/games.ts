// Jogos curtos dentro de uma conversa. O tabuleiro vive na própria mensagem e é o motor que diz se a jogada vale.
import { beats, COLS, landing, lineOf, ROWS } from './board';
import { ban, changed, need, person, write, type Ctx } from './ctx';
import { canWrite, chatIds, enter, messageView, say } from './chats';
import { Fault, id, int, obj, one } from './schema';
import { GAMES } from './types';
import type * as T from './types';

export const newGame = (kind: T.GameKind, players: string[]): T.GameRow => ({ kind, players, turn: players.length > 1 ? 1 : 0, board: '.'.repeat(kind === 'galo' ? 9 : kind === 'quatro' ? COLS * ROWS : 0), ...(kind === 'ppt' && { picks: [null, null], rounds: [] }) });

/** Aplica uma jogada. Falha se não for a vez da pessoa ou se a casa não estiver livre. */
export function step(g: T.GameRow, seat: 0 | 1, move: number): T.GameRow {
  if (g.winner !== undefined || g.draw) ban('Este jogo já acabou.');
  if (g.kind === 'ppt') {
    if (move > 2) throw new Fault('Escolhe pedra, papel ou tesoura.'); const picks = [...g.picks!]; if (picks[seat] !== null) ban('Já escolheste. Falta a outra pessoa.'); picks[seat] = move; if (picks.includes(null)) return { ...g, picks };
    const rounds = [...g.rounds!, picks as number[]], wins = [0, 1].map((s) => rounds.filter(([a, b]) => beats(a!, b!) === s).length), won = wins.findIndex((n) => n === 2); return { ...g, rounds, picks: [null, null], ...(won >= 0 && { winner: won as 0 | 1 }) };
  }
  if (g.turn !== seat) ban('Ainda não é a tua vez.'); const at = landing(g.kind, g.board, move); if (at < 0) throw new Fault('Essa casa já está ocupada.');
  const board = g.board.slice(0, at) + seat + g.board.slice(at + 1), line = lineOf(g.kind, board); return { ...g, board, turn: seat ? 0 : 1, ...(line ? { line, winner: seat } : !board.includes('.') && { draw: true }) };
}
/** A jogada de um adversário inventado: ganha se puder, tapa se tiver de ser, e no resto joga à sorte. */
export function guess(g: T.GameRow, seat: 0 | 1): number {
  if (g.kind === 'ppt') return Math.floor(Math.random() * 3); const free = Array.from({ length: g.kind === 'galo' ? 9 : COLS }, (_, k) => k).filter((k) => landing(g.kind, g.board, k) >= 0);
  for (const who of [seat, seat ? 0 : 1]) for (const k of free) { const at = landing(g.kind, g.board, k); if (lineOf(g.kind, g.board.slice(0, at) + who + g.board.slice(at + 1))) return k; }
  return free[Math.floor(Math.random() * free.length)] ?? 0;
}
export function gameView(x: Ctx, g: T.GameRow, canPlay: boolean): T.GameView {
  const at = g.players.indexOf(x.me), seat = at < 0 ? undefined : at as 0 | 1, over = g.winner !== undefined || !!g.draw, open = !over && g.players.length < 2;
  return { kind: g.kind, players: g.players.map((p) => person(x, p)), board: g.board, turn: g.turn, over, draw: !!g.draw, line: g.line ?? [], rounds: g.rounds ?? [], picked: (g.picks ?? []).map((p) => p !== null), open: open && seat === undefined && canPlay, ...(seat !== undefined && { seat }), ...(g.winner !== undefined && { winner: g.winner }), mine: canPlay && !over && seat !== undefined && (g.kind === 'ppt' ? g.picks![seat] === null : g.players.length > 1 && g.turn === seat) };
}

export const games = {
  startGame: write('chats', obj({ chat: id, kind: one(...GAMES) }), (x, i) => { const { c } = enter(x, i.chat), other = c.kind === 'privada' ? chatIds(x, c).find((u) => u !== x.me) : undefined; return say(x, c.id, { kind: 'jogo', game: newGame(i.kind, other ? [x.me, other] : [x.me]) }); }),
  playGame: write('chats', obj({ id, move: int(0, 8) }), (x, i) => {
    const m = need(x.db.messages.get(i.id)), { c, m: s } = enter(x, m.chat); let g = need(m.game, 'Este jogo já não existe.'); if (!canWrite(x, c, s)) ban('Não podes jogar nesta conversa.');
    // Num grupo joga quem chegar primeiro.
    if (!g.players.includes(x.me)) { if (g.players.length > 1) ban('Este jogo já tem dois jogadores.'); g = { ...g, players: [...g.players, x.me], turn: 1 }; }
    const seat = g.players.indexOf(x.me) as 0 | 1; if (g.players.length < 2 && g.kind !== 'ppt') ban('Ainda falta alguém para jogar contigo.'); g = step(g, seat, i.move); x.db.messages.patch(m.id, { game: g }); changed(x, chatIds(x, c), 'chats');
    const other = g.players[seat ? 0 : 1], v = other ? x.db.users.get(other) : undefined, o = other ? x.db.chatMembers.get(`${c.id}:${other}`) : undefined, name = x.db.users.get(x.me)!.name;
    if (v?.settings.avisos.mensagens && !v.memorial && !((o?.muted ?? 0) > x.now)) x.env.push(v.id, { title: name, text: g.winner !== undefined || g.draw ? 'O jogo acabou. Vê como ficou.' : 'É a tua vez de jogar.', href: `/mensagens/${c.id}`, tag: m.id, group: 'mensagens' });
    return messageView(x, c, x.db.messages.get(m.id)!, x.db.chatMembers.by('chat', c.id));
  }),
};
