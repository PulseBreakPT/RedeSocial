// Jogos curtos dentro de uma conversa. O tabuleiro vive na própria mensagem e é o motor que diz se a jogada vale.
import { beats, COLS, isTable, landing, LETTERS, lettersOf, lineOf, LIVES, maskOf, missesOf, ROWS } from './board';
import { ban, blocked, changed, need, person, write, type Ctx, quiet } from './ctx';
import { canWrite, canInteractMessage, messageAudience, chatIds, enter, messageView, say } from './chats';
import { Fault, id, int, obj, one, opt, text } from './schema';
import { GAMES } from './types';
import type * as T from './types';

type Mesas = Pick<typeof import('./mesas'), 'openTable' | 'tableView'>;
let tables: Mesas | undefined;
/** Quem junta as operações todas entrega aqui os jogos de mesa. Na demonstração só vêm quando há um. */
export const setTables = (m: Mesas) => { tables = m; }, hasTables = () => !!tables;

export const newGame = (kind: T.GameKind, players: string[]): T.GameRow => ({ kind, players, turn: players.length > 1 ? 1 : 0, board: '.'.repeat(kind === 'galo' ? 9 : kind === 'quatro' ? COLS * ROWS : 0), ...(kind === 'ppt' && { picks: [null, null], rounds: [] }) });

/** Aplica uma jogada. Falha se não for a vez da pessoa ou se a casa não estiver livre. */
export function step(g: T.GameRow, seat: 0 | 1, move: number): T.GameRow {
  if (g.winner !== undefined || g.draw) ban('Este jogo já acabou.');
  if (g.kind === 'ppt') {
    if (move > 2) throw new Fault('Escolhe pedra, papel ou tesoura.'); const picks = [...g.picks!]; if (picks[seat] !== null) ban('Já escolheste. Falta a outra pessoa.'); picks[seat] = move; if (picks.includes(null)) return { ...g, picks };
    const rounds = [...g.rounds!, picks as number[]], wins = [0, 1].map((s) => rounds.filter(([a, b]) => beats(a!, b!) === s).length), won = wins.findIndex((n) => n === 2); return { ...g, rounds, picks: [null, null], ...(won >= 0 && { winner: won as 0 | 1 }) };
  }
  if (g.kind === 'forca') {
    if (seat === 0) ban('Quem escolheu a palavra não adivinha.'); const l = LETTERS[move]; if (!l || g.board.includes(l)) throw new Fault('Essa letra já foi dita.'); const board = g.board + l;
    return { ...g, board, ...(lettersOf(g.word!).every((k) => board.includes(k)) ? { winner: 1 as const } : missesOf(g.word!, board).length >= LIVES && { winner: 0 as const }) };
  }
  if (g.turn !== seat) ban('Ainda não é a tua vez.'); const at = landing(g.kind, g.board, move); if (at < 0) throw new Fault('Essa casa já está ocupada.');
  const board = g.board.slice(0, at) + seat + g.board.slice(at + 1), line = lineOf(g.kind, board); return { ...g, board, turn: seat ? 0 : 1, ...(line ? { line, winner: seat } : !board.includes('.') && { draw: true }) };
}
/** A jogada de um adversário inventado: ganha se puder, tapa se tiver de ser, e no resto joga à sorte. */
export function guess(g: T.GameRow, seat: 0 | 1): number {
  if (g.kind === 'ppt') return Math.floor(Math.random() * 3); if (g.kind === 'forca') return LETTERS.indexOf([...'aeosrindmutclpvghqbfzjxkyw'].find((k) => !g.board.includes(k)) ?? 'a'); const free = Array.from({ length: g.kind === 'galo' ? 9 : COLS }, (_, k) => k).filter((k) => landing(g.kind, g.board, k) >= 0);
  for (const who of [seat, seat ? 0 : 1]) for (const k of free) { const at = landing(g.kind, g.board, k); if (lineOf(g.kind, g.board.slice(0, at) + who + g.board.slice(at + 1))) return k; }
  return free[Math.floor(Math.random() * free.length)] ?? 0;
}
export function gameView(x: Ctx, g: T.GameRow, canPlay: boolean, score?: [number, number], chat?: T.ChatRow): T.GameView {
  if (isTable(g.kind)) { const v = tables?.tableView(x, g, canPlay, chat) ?? { over: false, mine: false }; return { kind: g.kind, players: g.players.map((p) => person(x, p)), board: '', turn: 0, draw: false, line: [], rounds: [], picked: [], open: false, ...v }; }
  const at = g.players.indexOf(x.me), seat = at < 0 ? undefined : at as 0 | 1, over = g.winner !== undefined || !!g.draw, open = !over && g.players.length < 2;
  return { kind: g.kind, players: g.players.map((p) => person(x, p)), board: g.board, turn: g.turn, over, draw: !!g.draw, line: g.line ?? [], rounds: g.rounds ?? [], picked: (g.picks ?? []).map((p) => p !== null), open: open && seat === undefined && canPlay, ...(seat !== undefined && { seat }), ...(g.winner !== undefined && { winner: g.winner }), ...(score && { score }), ...(g.kind === 'forca' && { word: over || seat === 0 ? g.word! : maskOf(g.word!, g.board), missed: missesOf(g.word!, g.board) }), mine: canPlay && !over && seat !== undefined && (g.kind === 'ppt' ? g.picks![seat] === null : g.players.length > 1 && g.turn === seat) };
}

/** Quantos jogos deste tipo ganhou cada um, nesta conversa, até este. Só se conta quando o jogo acaba. */
export function scoreOf(x: Ctx, m: T.MessageRow): [number, number] | undefined {
  const g = m.game!, [a, b] = g.players; if (!a || !b || (g.winner === undefined && !g.draw)) return; const n: [number, number] = [0, 0];
  for (const k of x.db.messages.by('chat', m.chat)) { const o = k.game; if (!o || k.deleted || k.at > m.at || o.kind !== g.kind || o.winner === undefined || !o.players.includes(a) || !o.players.includes(b)) continue; n[o.players[o.winner] === a ? 0 : 1]++; }
  return n;
}

export const games = {
  startGame: write('chats', obj({ chat: id, kind: one(...GAMES), word: opt(text(24)) }), (x, i) => {
    const { c } = enter(x, i.chat), other = c.kind === 'privada' ? chatIds(x, c).find((u) => u !== x.me) : undefined; if (i.kind === 'forca' && (!/^[\p{L} -]+$/u.test(i.word ?? '') || lettersOf(i.word!).length < 3)) throw new Fault('Escolhe uma palavra com pelo menos três letras diferentes.');
    if (isTable(i.kind)) return say(x, c.id, { kind: 'jogo', game: need(tables).openTable(x, i.kind, other) });
    return say(x, c.id, { kind: 'jogo', game: { ...newGame(i.kind, other ? [x.me, other] : [x.me]), ...(i.kind === 'forca' && { word: i.word! }) } });
  }),
  playGame: write('chats', obj({ id, move: int(0, 25) }), (x, i) => {
    const m = need(x.db.messages.get(i.id)), { c, m: s } = enter(x, m.chat); let g = need(m.game, 'Este jogo já não existe.'); if (isTable(g.kind)) ban('Este jogo joga-se de outra maneira.'); if(!canWrite(x,c,s)||!canInteractMessage(x,c,m,s)||g.players.some(u=>blocked(x,x.me,u)))ban('Não podes jogar neste jogo.');
    // Num grupo joga quem chegar primeiro.
    if (!g.players.includes(x.me)) { if (g.players.length > 1) ban('Este jogo já está completo.'); g = { ...g, players: [...g.players, x.me], turn: 1 }; }
    const seat = g.players.indexOf(x.me) as 0 | 1; if (g.players.length < 2 && g.kind !== 'ppt') ban('Ainda falta alguém para jogar contigo.'); g = step(g, seat, i.move); x.db.messages.patch(m.id, { game: g }); changed(x,messageAudience(x,c,x.me),'chats');
    const other = g.players[seat ? 0 : 1], v = other ? x.db.users.get(other) : undefined, o = other ? x.db.chatMembers.get(`${c.id}:${other}`) : undefined, name = x.db.users.get(x.me)!.name;
    if (v&&!blocked(x,x.me,v.id)&&v.settings.avisos.mensagens && !quiet(x, v.settings) && !v.memorial && !((o?.muted ?? 0) > x.now)) x.env.push(v.id, { title: name, text: g.winner !== undefined || g.draw ? 'O jogo acabou. Vê como ficou.' : 'É a tua vez de jogar.', href: `/mensagens/${c.id}`, tag: m.id, group: 'mensagens' });
    return messageView(x, c, x.db.messages.get(m.id)!, x.db.chatMembers.by('chat', c.id));
  }),
};
