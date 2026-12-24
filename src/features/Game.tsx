// Jogos dentro da conversa: galo, quatro em linha e pedra, papel, tesoura.
import * as stylex from '@stylexjs/stylex';
import { Circle, Gamepad2, Grid3x3, Hand, HandFist, Hourglass, RotateCcw, Scissors, X } from 'lucide-react';
import { beats, COLS, landing, ROWS } from '../../core/board';
import type { GameKind, GameView, Message } from '../../core/types';
import { useDo } from '../api/queries';
import { t } from '../lib/i18n';
import { firstName } from '../lib/util';
import { bp, c, ease } from '../theme/tokens.stylex';
import { Avatar, Button, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Line, Row, Stack } from '../ui/kit';
import { show } from '../ui/modal';

const drop = stylex.keyframes({ from: { translate: '0 -160%' }, '70%': { translate: '0 0' }, '84%': { translate: '0 -10%' } }), mark = stylex.keyframes({ from: { opacity: 0, scale: 0.4 } });
const s = stylex.create({
  box: { display: 'grid', gap: 12, width: { default: 284, [bp.phone]: 256 }, maxWidth: '100%', padding: 14 }, head: { display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }, side: { display: 'flex', alignItems: 'center', gap: 7, flexGrow: 1, flexBasis: 0, padding: 6, borderRadius: 12, fontSize: 14, fontWeight: 650, borderWidth: 2, borderStyle: 'solid', borderColor: 'transparent' }, now: { borderColor: c.link }, name: { flexGrow: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, wait: { display: 'grid', placeItems: 'center', width: 26, height: 26, borderRadius: '50%', backgroundColor: c.hover, color: c.muted },
  zero: { color: c.link }, one: { color: c.like }, say: { minHeight: 20, fontSize: 14, fontWeight: 600, textAlign: 'center' },
  galo: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }, cell: { display: 'grid', placeItems: 'center', aspectRatio: '1', borderRadius: 14, backgroundColor: { default: c.paper, ':enabled:hover': c.hover }, boxShadow: `inset 0 0 0 1px ${c.edge}`, cursor: { default: 'default', ':enabled': 'pointer' }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link }, won: { boxShadow: 'inset 0 0 0 3px currentColor' }, in: { display: 'grid', animationName: mark, animationDuration: '240ms', animationTimingFunction: ease.spring },
  quatro: { display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', padding: 5, borderRadius: 16, backgroundColor: c.solid, overflow: 'hidden' }, col: { display: 'grid', gap: 4, padding: 2, borderRadius: 10, overflow: 'hidden', cursor: { default: 'default', ':enabled': 'pointer' }, backgroundColor: { default: 'transparent', ':enabled:hover': '#ffffff2e' }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: '#ffffff', outlineOffset: -2 }, hole: { display: 'block', aspectRatio: '1', borderRadius: '50%', backgroundColor: 'light-dark(#173a9e, #14192b)' }, disc: { display: 'grid', placeItems: 'center', height: '100%', borderRadius: '50%', animationName: drop, animationDuration: '380ms', animationTimingFunction: 'ease-in' }, white: { backgroundColor: '#ffffff' }, red: { backgroundColor: '#ff7393' }, star: { width: '38%', height: '38%', borderRadius: '50%', backgroundColor: '#1f1b1c' },
  hands: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }, hand: { display: 'grid', justifyItems: 'center', gap: 5, paddingBlock: 13, borderRadius: 14, backgroundColor: { default: c.paper, ':enabled:hover': c.hover }, boxShadow: `inset 0 0 0 1px ${c.edge}`, fontSize: 13, fontWeight: 650, opacity: { default: 1, ':disabled': 0.55 }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link }, round: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, fontSize: 13, color: c.muted }, lost: { opacity: 0.4 }, best: { color: c.ink },
});
export const GAME: Record<GameKind, [string, string, typeof X]> = { galo: ['Jogo do galo', 'Três em linha, à vez', Grid3x3], quatro: ['Quatro em linha', 'Deixa cair as peças e junta quatro', Circle], ppt: ['Pedra, papel, tesoura', 'Ganha quem fizer duas rondas', Scissors] };
const HANDS = [['Pedra', HandFist], ['Papel', Hand], ['Tesoura', Scissors]] as const;
const who = (g: GameView, k: number) => (g.seat === k ? t('Tu') : g.players[k] ? firstName(g.players[k].name) : '…');
function Side({ g, k }: { g: GameView; k: 0 | 1 }) {
  const p = g.players[k], turn = !g.over && (g.kind === 'ppt' ? !!p && !g.picked[k] : g.players.length > 1 && g.turn === k), wins = g.rounds.filter(([a, b]) => beats(a!, b!) === k).length;
  return <span {...stylex.props(s.side, turn && s.now)}>{p ? <Avatar who={p} size={26} /> : <span {...stylex.props(s.wait)}><Icon as={Hourglass} size={14} /></span>}<span {...stylex.props(s.name)}>{who(g, k)}</span>{g.kind === 'ppt' ? <span>{wins}</span> : g.kind === 'galo' ? <Icon as={k ? Circle : X} size={16} style={k ? s.one : s.zero} /> : <i aria-hidden style={{ width: 14, height: 14, borderRadius: '50%', boxShadow: '0 0 0 1px #8d898c' }} {...stylex.props(k ? s.red : s.white)} />}</span>;
}
export function GameBubble({ m, chat, canPlay }: { m: Message; chat: string; canPlay: boolean }) {
  const g = m.game!, go = useDo('playGame', { also: ['chats'] }), again = useDo('startGame'), can = canPlay && !go.isPending && (g.mine || g.open), play = (move: number) => go.mutate({ id: m.id, move });
  const say = g.over ? g.draw ? t('Empate. Ninguém ganhou.') : g.seat === g.winner ? t('Ganhaste!') : t('Ganhou {name}.', { name: who(g, g.winner!) }) : g.open ? t('Joga quem chegar primeiro.') : g.players.length < 2 ? t('À espera de quem jogue contigo.') : g.mine ? t('É a tua vez.') : g.seat === undefined ? t('Joga {name}.', { name: who(g, g.turn) }) : g.kind === 'ppt' ? t('Já escolheste. Falta {name}.', { name: who(g, g.seat ? 0 : 1) }) : t('À espera de {name}.', { name: who(g, g.turn) });
  return <div {...stylex.props(s.box)}>
    <span {...stylex.props(s.head)}><Icon as={GAME[g.kind][2]} size={18} />{t(GAME[g.kind][0])}</span>
    <Line gap={6}><Side g={g} k={0} /><Side g={g} k={1} /></Line>
    {g.kind === 'galo' && <div {...stylex.props(s.galo)}>{[...g.board].map((b, i) => <button key={i} type="button" disabled={!can || b !== '.'} aria-label={t('Linha {r}, coluna {c}: {what}', { r: Math.floor(i / 3) + 1, c: (i % 3) + 1, what: b === '.' ? t('vazia') : who(g, Number(b)) })} onClick={() => play(i)} {...stylex.props(s.cell, b === '0' ? s.zero : b === '1' && s.one, g.line.includes(i) && s.won)}>{b !== '.' && <span {...stylex.props(s.in)}><Icon as={b === '0' ? X : Circle} size={38} /></span>}</button>)}</div>}
    {g.kind === 'quatro' && <div {...stylex.props(s.quatro)}>{Array.from({ length: COLS }, (_, col) => { const cells = Array.from({ length: ROWS }, (_x, r) => r * COLS + col); return <button key={col} type="button" disabled={!can || landing('quatro', g.board, col) < 0} aria-label={t('Coluna {n}: {what}', { n: col + 1, what: cells.map((k) => g.board[k]).filter((b) => b !== '.').map((b) => who(g, Number(b))).reverse().join(', ') || t('vazia') })} onClick={() => play(col)} {...stylex.props(s.col)}>{cells.map((k) => <span key={k} {...stylex.props(s.hole)}>{g.board[k] !== '.' && <span {...stylex.props(s.disc, g.board[k] === '0' ? s.white : s.red)}>{g.line.includes(k) && <i {...stylex.props(s.star)} />}</span>}</span>)}</button>; })}</div>}
    {g.kind === 'ppt' && <>{g.rounds.map(([a, b], i) => { const w = beats(a!, b!); return <div key={i} {...stylex.props(s.round)}><span {...stylex.props(w === 1 ? s.lost : s.best)}><Icon as={HANDS[a!]![1]} size={26} /></span>{w < 0 ? t('empate') : t('ronda {n}', { n: i + 1 })}<span {...stylex.props(w === 0 ? s.lost : s.best)}><Icon as={HANDS[b!]![1]} size={26} /></span></div>; })}{!g.over && <div {...stylex.props(s.hands)}>{HANDS.map(([name, icon], k) => <button key={name} type="button" disabled={!can} onClick={() => play(k)} {...stylex.props(s.hand)}><Icon as={icon} size={28} />{t(name)}</button>)}</div>}</>}
    <span role="status" {...stylex.props(s.say)}>{say}</span>
    {g.over && canPlay && <Button small icon={RotateCcw} disabled={again.isPending} onClick={() => again.mutate({ chat, kind: g.kind })}>{t('Jogar outra vez')}</Button>}
  </div>;
}
export const openGames = (chat: string) => show((close) => <Games chat={chat} onClose={close} />);
function Games({ chat, onClose }: { chat: string; onClose: () => void }) { const go = useDo('startGame', { done: onClose }); return <Dialog title={t('Jogar')} onClose={onClose}><Stack gap={2}>{(Object.keys(GAME) as GameKind[]).map((k) => <Row key={k} flat lead={<Icon as={GAME[k][2]} size={24} />} title={t(GAME[k][0])} sub={t(GAME[k][1])} onClick={() => { if (!go.isPending) go.mutate({ chat, kind: k }); }} />)}</Stack></Dialog>; }
export const GameIcon = Gamepad2;
