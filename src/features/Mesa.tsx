// Os jogos de mesa de uma conversa. Na mensagem vê-se como está o jogo; a mesa abre-se numa janela, com as cartas do tamanho de um dedo.
import { ArrowLeft, ArrowRight, Check, Club, Delete, Diamond, Heart, House, Plus, RotateCcw, Spade, X, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type CSSProperties } from 'react';
import { RANKS, ROUNDS, TILES, TRIES } from '../../core/cartas';
import type { MesaView } from '../../core/mesas';
import type { GameKind, GameView, Message } from '../../core/types';
import { useDo, useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { firstName, fold, plural } from '../lib/util';
import { liquidNight } from '../theme/themes';
import * as stylex from '@stylexjs/stylex';
import { Avatar, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { show } from '../ui/modal';
import { Failed } from './PostList';
import './jogo.css';
import './mesa.css';

const NAIPES: [LucideIcon, string][] = [[Heart, 'copas'], [Diamond, 'ouros'], [Spade, 'espadas'], [Club, 'paus']];
const naipe = (k: number) => Math.floor(k / 10), nome = (k: number) => t('{rank} de {suit}', { rank: ({ A: 'Ás', R: 'Rei', V: 'Valete', D: 'Dama' } as Record<string, string>)[RANKS[k % 10]!] ?? RANKS[k % 10]!, suit: NAIPES[naipe(k)]![1] });
/** Valor e naipe ao canto, para se ler mesmo com a carta tapada; no meio, o naipe em grande. As figuras levam moldura. */
function Carta({ k }: { k: number }) { const s = naipe(k), r = RANKS[k % 10]!, As = NAIPES[s]![0]; return <span className="ms-carta" data-cor={s < 2 ? 'rubra' : undefined} data-figura={'RVD'.includes(r) ? r : undefined}><b>{r}<Icon as={As} size={12} /></b><i><Icon as={As} size={24} /></i></span>; }
const Costas = ({ n, deitadas }: { n: number; deitadas?: boolean }) => <span className="ms-costas" data-pedras={deitadas || undefined} aria-hidden>{Array.from({ length: Math.min(n, 10) }, (_, k) => <i key={k} />)}</span>;
/** Onde ficam as pintas de cada número, numa grelha de três por três. */
const PINTAS = [[], [4], [2, 6], [2, 4, 6], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
const Metade = ({ n }: { n: number }) => <i>{Array.from({ length: 9 }, (_, k) => <u key={k} data-on={PINTAS[n]!.includes(k) || undefined} />)}</i>;
const Pedra = ({ a, b, lying, ponta }: { a: number; b: number; lying?: boolean; ponta?: boolean }) => <span className="ms-pedra" data-deitada={lying || undefined} data-ponta={ponta || undefined}><Metade n={a} /><Metade n={b} /></span>;
const quem = (v: MesaView, n: number) => (v.me === n ? t('Tu') : v.seats[n]?.person ? firstName(v.seats[n]!.person!.name) : t('A casa'));
const ganhou = (v: MesaView) => v.me !== undefined && !!v.won?.includes(v.me);
/** Os nomes de quem ganhou, ou da equipa que ganhou. */
const vencedores = (v: MesaView) => { const l = v.won ?? []; return ganhou(v) ? t('Ganhaste!') : t(l.length > 1 ? 'Ganharam {who}.' : 'Ganhou {who}.', { who: l.map((n) => quem(v, n)).join(t(' e ')) }); };
/** Como está o jogo, numa frase. */
function estado(g: GameView, here = 0): string {
  const v = g.mesa; if (g.palavra) return g.palavra.won ? t('Descobriram a palavra!') : g.over ? t('A palavra era «{w}».', { w: g.palavra.answer! }) : g.palavra.wait ? t('Boa tentativa. Agora é a vez de outra pessoa.') : plural(TRIES - g.palavra.tries.length, 'tentativa por usar', 'tentativas por usar');
  if (g.quem) return g.quem.finished ? t('Acertaste em {n} de 5.', { n: certas(g) }) : g.quem.asks.length > 1 ? t('Vais na pergunta {n} de 5.', { n: g.quem.asks.length }) : t('Cinco perguntas sobre Portugal. Cada pessoa responde quando quiser.');
  if (!v) return ''; if (v.phase === 'espera') return v.me !== undefined ? here > 1 || g.kind === 'sueca' ? t(g.kind === 'sueca' ? 'Quando quiseres, dá as cartas.' : 'Quando quiseres, dá as peças.') : t('À espera de quem se sente à mesa.') : t('Há lugar à mesa.');
  if (v.phase === 'fim') return v.shut ? t('O jogo fechou. {who}', { who: vencedores(v) }) : vencedores(v); if (v.phase === 'pausa') { const r = v.result!; return r.team === undefined ? t('60 a 60: ninguém leva esta.') : v.me !== undefined ? r.team === v.me % 2 ? t(r.n > 1 ? 'Levaram {n} partidas de uma vez!' : 'Esta foi vossa.', { n: r.n }) : t('Esta foi para eles.') : t('A mão acabou.'); }
  return g.mine ? t('É a tua vez.') : t('É a vez de {name}.', { name: quem(v, v.seats.findIndex((s) => s?.turn)) });
}
const certas = (g: GameView) => g.quem!.asks.filter((k) => k.mine !== undefined && k.mine === k.right).length;
const TITULO: Partial<Record<GameKind, string>> = { sueca: 'Sueca', domino: 'Dominó', palavra: 'A palavra', quem: 'Quem sabe?' };
export const openMesa = (id: string, chat: string, kind: GameKind) => show((close) => <Mesa id={id} chat={chat} kind={kind} onClose={close} />);

/** O desenho de cada jogo na mensagem: cartas em leque, peças, letras ou as cinco perguntas. */
function Montra({ g }: { g: GameView }) {
  if (g.palavra) return <Grelha g={g} small />; if (g.quem) return <Passos g={g} />;
  const v = g.mesa!, mine = v.hand.slice(0, 5);
  if (g.kind === 'sueca') return <span className="ms-leque" aria-hidden>{(mine.length > 2 ? mine.map((k) => k.id) : [0, 20, 32]).map((k, i, l) => <span key={k} style={{ '--i': i - (l.length - 1) / 2 } as CSSProperties}><Carta k={k} /></span>)}</span>;
  return <span className="ms-tres" aria-hidden>{(v.line?.length ? v.line.slice(-3).map((k) => k.t) : [[6, 6], [6, 3], [3, 1]]).map(([a, b]) => <Pedra key={`${a}-${b}`} a={a!} b={b!} lying={a !== b} />)}</span>;
}
export default function MesaBubble({ m, chat, canPlay }: { m: Message; chat: string; canPlay: boolean }) {
  const g = m.game!, v = g.mesa, open = () => openMesa(m.id, chat, g.kind);
  return <><Montra g={g} />
    {v && <div className="ms-caras">{v.seats.map((s, n) => <span key={n} data-vez={s?.turn || undefined}>{s?.person ? <Avatar who={s.person} size={32} /> : <i><Icon as={s ? House : Plus} size={16} /></i>}<small>{s ? quem(v, n) : t('livre')}</small></span>)}</div>}
    <span role="status" className="jg-diz" data-fim={g.over || undefined}>{estado(g, g.players.length)}</span>
    <button type="button" className="jg-botao" data-calma={!g.mine && v?.phase !== 'espera' ? '' : undefined} onClick={open}>{v ? g.mine ? t('Jogar') : canPlay && v.me === undefined && v.phase === 'espera' ? t('Sentar-me à mesa') : t('Ver a mesa') : g.mine ? g.quem ? t('Responder') : t('Tentar') : t('Ver como ficou')}</button>
  </>;
}

function Mesa({ id, chat, kind, onClose }: { id: string; chat: string; kind: GameKind; onClose: () => void }) {
  const { data: m, error, refetch } = useGet('getTable', { id }), again = useDo('startGame', { done: (r) => { onClose(); openMesa(r.id, chat, kind); } }), g = m?.game, x = stylex.props(liquidNight);
  return <Dialog title={t(TITULO[kind]!)} onClose={onClose}>{error ? <Failed error={error} retry={() => void refetch()} /> : <div {...x} className={`${x.className} jg-pano ms-jogo`} data-jogo={kind}>
    {!g ? null : g.palavra ? <Palavra id={id} g={g} /> : g.quem ? <Quem id={id} g={g} /> : g.mesa!.phase === 'espera' ? <Lugares id={id} g={g} /> : g.kind === 'sueca' ? <Sueca id={id} g={g} /> : <Domino id={id} g={g} />}
    {g?.over && <button type="button" className="jg-botao" disabled={again.isPending} onClick={() => again.mutate({ chat, kind })}><Icon as={RotateCcw} size={18} />{t('Jogar outra vez')}</button>}
  </div>}</Dialog>;
}

/** Antes de começar: escolhe-se o lugar e, na sueca, o parceiro é quem fica à frente. */
function Lugares({ id, g }: { id: string; g: GameView }) {
  const v = g.mesa!, sit = useDo('sitTable', { also: ['chats'] }), deal = useDo('dealTable', { also: ['chats'] }), sueca = g.kind === 'sueca', all = sueca || v.seats.length > 3 || v.seats.includes(null) ? v.seats : [...v.seats, null];
  return <><div className="ms-lugares" data-n={all.length}>{all.map((s, n) => <button key={n} type="button" data-lugar={n} disabled={sit.isPending || (!!s && v.me !== n)} onClick={() => sit.mutate({ id, seat: n })} aria-label={s ? v.me === n ? t('O teu lugar. Toca para te levantares.') : quem(v, n) : t('Sentar-me aqui')}>{s?.person ? <Avatar who={s.person} size={60} /> : <i><Icon as={Plus} size={24} /></i>}<small>{s ? quem(v, n) : t('Lugar livre')}</small></button>)}<span className="ms-meio" aria-hidden><Montra g={{ ...g, mesa: { ...v, hand: [] } }} /></span></div>
    <p className="ms-diz">{sueca ? t('Quem fica à tua frente joga contigo. A casa ocupa os lugares que ficarem vazios.') : t('De duas a quatro pessoas. Com quatro, joga-se aos pares.')}</p>
    {v.canDeal && <button type="button" className="jg-botao" disabled={deal.isPending} onClick={() => deal.mutate({ id })}>{t(sueca ? 'Dar as cartas' : 'Dar as peças')}</button>}</>;
}
const Parte = ({ v, n, onde, pedras }: { v: MesaView; n: number; onde: string; pedras?: boolean }) => { const s = v.seats[n]!; return <span className="ms-parte" data-onde={onde} data-vez={s.turn || undefined} data-ganhou={v.won?.includes(n) || undefined}><Costas n={s.n} {...(pedras && { deitadas: true })} />{s.person ? <Avatar who={s.person} size={40} /> : <i><Icon as={House} size={20} /></i>}<small>{quem(v, n)}</small><em aria-label={t('{n} por jogar', { n: s.n })}>{s.n}</em>{v.passed?.includes(n) && <u>{t('Passou')}</u>}</span>; };
function Ausente({ id, v }: { id: string; v: MesaView }) { const go = useDo('houseTable', { also: ['chats'] }); return v.me !== undefined && v.seats.some((s) => s?.away) ? <button type="button" className="jg-botao" data-calma="" disabled={go.isPending} onClick={() => go.mutate({ id })}><Icon as={House} size={18} />{t('A casa joga por quem falta')}</button> : null; }
const Estado = ({ g, children }: { g: GameView; children?: string }) => <p className="ms-vez" role="status" data-minha={g.mine && g.mesa?.phase === 'joga' ? '' : undefined} data-fim={g.over || undefined}>{children}{estado(g, 4)}</p>;

function Sueca({ id, g }: { id: string; g: GameView }) {
  const v = g.mesa!, lay = useDo('layTable', { also: ['chats'] }), deal = useDo('dealTable', { also: ['chats'] }), me = v.me ?? 0, mine = me % 2, now = v.trick!.length ? v.trick! : v.last?.cards ?? [], old = !v.trick!.length, onde = ['baixo', 'direita', 'cima', 'esquerda'], mid = (v.hand.length - 1) / 2;
  const equipa = (k: number, name: string) => <span className="ms-equipa"><small>{name}</small><b>{v.points![k]}</b><span role="img" aria-label={t('{n} de {m} partidas', { n: v.tally![k]!, m: ROUNDS })}>{Array.from({ length: ROUNDS }, (_, n) => <i key={n} data-on={n < v.tally![k]! || undefined} />)}</span></span>;
  return <><div className="ms-placar">{equipa(mine, v.me === undefined ? t('Equipa 1') : t('Nós'))}<span className="ms-trunfo"><small>{t('Trunfo')}</small><span role="img" aria-label={nome(v.trump!)}><Carta k={v.trump!} /></span></span>{equipa(1 - mine, v.me === undefined ? t('Equipa 2') : t('Eles'))}</div>
    <div className="ms-roda">{v.seats.map((_, k) => { const at = onde[(k - me + 4) % 4]!; return (at !== 'baixo' || v.me === undefined) && <Parte key={k} v={v} n={k} onde={at} />; })}<div className="ms-vaza" data-velha={old || undefined} aria-label={old ? t('A última vaza') : t('A vaza')}>{now.map((k) => <span key={k.card} data-onde={onde[(k.seat - me + 4) % 4]} data-levou={(old && v.last?.won === k.seat) || undefined} role="img" aria-label={`${quem(v, k.seat)}: ${nome(k.card)}`}><Carta k={k.card} /></span>)}</div></div>
    <Estado g={g}>{old && v.last && v.phase === 'joga' && v.last.won !== v.me ? `${t('{who} levou a vaza.', { who: quem(v, v.last.won) })} ` : ''}</Estado>
    {v.hand.length > 0 && <div className="ms-mao" data-vez={g.mine || undefined} role="group" aria-label={t('As tuas cartas')}>{v.hand.map((k, n) => <button key={k.id} type="button" style={{ '--i': n - mid } as CSSProperties} data-serve={(g.mine && k.ok) || undefined} disabled={!g.mine || !k.ok || lay.isPending} aria-label={nome(k.id)} onClick={() => lay.mutate({ id, card: k.id })}><Carta k={k.id} /></button>)}</div>}
    {v.canDeal && <button type="button" className="jg-botao" disabled={deal.isPending} onClick={() => deal.mutate({ id })}>{t('Dar outra vez')}</button>}<Ausente id={id} v={v} /></>;
}
/** A fila do dominó dobra como na mesa: uma linha para lá, a seguinte para cá. Um duplo fica atravessado e ocupa metade. */
export function dobrar<T extends { t: readonly number[] }>(line: T[], wide: number): T[][] { const rows: T[][] = [[]]; let used = 0; for (const k of line) { const w = k.t[0] === k.t[1] ? 1 : 2; if (used + w > wide) { rows.push([]); used = 0; } rows.at(-1)!.push(k); used += w; } return rows; }
function Domino({ id, g }: { id: string; g: GameView }) {
  const v = g.mesa!, lay = useDo('layTable', { also: ['chats'] }), [pick, setPick] = useState<number>(), line = v.line ?? [], [l, r] = v.ends ?? [0, 0], go = (card: number, end?: 0 | 1) => { setPick(undefined); lay.mutate({ id, card, ...(end !== undefined && { end }) }); }, me = v.me ?? 0, n = v.seats.length, small = line.length > 8, rows = dobrar(line, small ? 14 : 10);
  useEffect(() => setPick(undefined), [line.length]);
  const play = (k: number) => { const [a, b] = TILES[k]!, both = line.length > 0 && l !== r && (a === l || b === l) && (a === r || b === r); if (both) setPick(k); else go(k); };
  return <><div className="ms-fila">{Array.from({ length: n }, (_, k) => (me + k) % n).filter((k) => k !== v.me).map((k) => <Parte key={k} v={v} n={k} onde="fila" pedras />)}</div>
    <div className="ms-linha" data-mini={small || undefined} data-uma={rows.length < 2 || undefined} role="img" aria-label={t('Na mesa: {tiles}', { tiles: line.map((k) => k.t.join('-')).join(', ') || t('nada') })}>{rows.map((row, y) => <div key={y}>{row.map((k) => { const [a, b] = y % 2 ? [k.t[1]!, k.t[0]!] : [k.t[0]!, k.t[1]!]; return <Pedra key={k.t.join()} a={a} b={b} lying={a !== b} ponta={g.mine && (k === line[0] || k === line.at(-1))} />; })}</div>)}</div>
    <Estado g={g}>{v.passed?.includes(v.me ?? -1) ? `${t('Não tinhas onde jogar e passaste.')} ` : ''}</Estado>
    {pick !== undefined && <div className="ms-pontas"><button type="button" className="jg-botao" onClick={() => go(pick, 0)}><Icon as={ArrowLeft} size={18} />{t('Na ponta do {n}', { n: l })}</button><button type="button" className="jg-botao" onClick={() => go(pick, 1)}>{t('Na ponta do {n}', { n: r })}<Icon as={ArrowRight} size={18} /></button></div>}
    {v.hand.length > 0 && <div className="ms-pedras" role="group" aria-label={t('As tuas peças')}>{v.hand.map((k) => <button key={k.id} type="button" aria-pressed={pick === k.id} data-serve={(g.mine && k.ok) || undefined} disabled={!g.mine || !k.ok || lay.isPending} aria-label={TILES[k.id]!.join('-')} onClick={() => play(k.id)}><Pedra a={TILES[k.id]![0]} b={TILES[k.id]![1]} /></button>)}</div>}
    {!!v.pile && !g.over && <p className="ms-diz"><small>{plural(v.pile, 'peça no monte', 'peças no monte')}</small></p>}
    {v.rest?.map((h, k) => h.length > 0 && v.me !== k && <p key={k} className="ms-sobras"><small>{t('{who} ficou com', { who: quem(v, k) })}</small>{h.map((p) => <Pedra key={p} a={TILES[p]![0]} b={TILES[p]![1]} lying />)}</p>)}<Ausente id={id} v={v} /></>;
}
const DIZ = ['não há', 'noutro sítio', 'no sítio certo'];
function Grelha({ g, small, draft = '' }: { g: GameView; small?: boolean; draft?: string }) {
  const { tries } = g.palavra!, left = g.over ? 0 : TRIES - tries.length, rows = small ? Math.min(left, 3 - Math.min(tries.length, 2)) : left;
  return <ol className="ms-letras" data-mini={small || undefined}>{(small ? tries.slice(-3) : tries).map((k) => <li key={k.word} aria-label={`${firstName(k.by.name)}: ${[...k.word].map((l, n) => `${l} ${t(DIZ[k.marks[n]!]!)}`).join(', ')}`}>{[...k.word].map((l, n) => <b key={n} data-m={k.marks[n]} style={{ '--n': n } as CSSProperties}>{l}</b>)}{!small && <Avatar who={k.by} size={24} />}</li>)}{Array.from({ length: rows }, (_, k) => <li key={`v${k}`} aria-hidden data-agora={!small && !k ? '' : undefined}>{[0, 1, 2, 3, 4].map((n) => <b key={n} data-cheia={(!k && draft[n]) || undefined}>{k ? '' : draft[n]}</b>)}</li>)}</ol>;
}
const TECLAS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
/** O teclado é da mesa: cada tecla guarda a cor do que já se sabe dela, e o do telemóvel não tapa a grelha. */
function Palavra({ id, g }: { id: string; g: GameView }) {
  const [w, set] = useState(''), go = useDo('guessWord', { also: ['chats'], done: () => set('') }), p = g.palavra!, can = !g.over && !p.wait && !go.isPending, known = new Map<string, number>();
  for (const k of p.tries) [...fold(k.word)].forEach((l, n) => known.set(l, Math.max(known.get(l) ?? 0, k.marks[n]!)));
  const send = () => { if (can && w.length === 5) go.mutate({ id, word: w }); }, tap = (l: string) => { if (can) set((x) => (x.length < 5 ? x + l : x)); }, back = () => set((x) => x.slice(0, -1));
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.ctrlKey || e.metaKey || e.altKey) return; const l = fold(e.key); if (/^[a-z]$/.test(l)) tap(l); else if (e.key === 'Backspace') back(); else if (e.key === 'Enter' && !(e.target as Element).closest('button')) send(); }; addEventListener('keydown', on); return () => removeEventListener('keydown', on); });
  return <><Grelha g={g} draft={w} /><p className="ms-vez" role="status" data-fim={g.over || undefined}>{estado(g)}</p>
    {!g.over && <div className="ms-teclas" role="group" aria-label={t('Escreve uma palavra com cinco letras')}><p role="status" className="ms-fora">{w}</p>{TECLAS.map((row, y) => <div key={row}>{y === 2 && <button type="button" data-larga="" disabled={!can || w.length !== 5} onClick={send}>{t('Tentar')}</button>}{[...row].map((l) => { const m = known.get(l); return <button key={l} type="button" disabled={!can} data-m={m} aria-label={m === undefined ? l : `${l}, ${t(DIZ[m]!)}`} onClick={() => tap(l)}>{l}</button>; })}{y === 2 && <button type="button" data-larga="" aria-label={t('Apagar a última letra')} disabled={!w} onClick={back}><Icon as={Delete} size={20} /></button>}</div>)}</div>}</>;
}
/** As cinco perguntas, com o que já se sabe de cada uma. */
const Passos = ({ g, at }: { g: GameView; at?: number }) => <ol className="ms-passos" aria-label={t('{n} certas até agora', { n: certas(g) })}>{[0, 1, 2, 3, 4].map((n) => { const k = g.quem!.asks[n], r = k?.mine === undefined ? undefined : k.mine === k.right; return <li key={n} data-aqui={n === at || undefined} data-r={r === undefined ? undefined : r ? 'sim' : 'nao'}>{r === undefined ? n + 1 : <Icon as={r ? Check : X} size={16} />}</li>; })}</ol>;
function Quem({ id, g }: { id: string; g: GameView }) {
  const v = g.quem!, [at, setAt] = useState(() => (v.finished ? 5 : v.asks.length - 1)), go = useDo('answerQuiz', { also: ['chats'] }), k = v.asks[at];
  if (!k) return <><p className="ms-vez" data-fim>{estado(g)}</p><ol className="ms-rever">{v.asks.map((q) => <li key={q.q} data-r={q.mine === q.right ? 'sim' : 'nao'}><i aria-label={q.mine === q.right ? t('Acertaste') : t('Falhaste')}><Icon as={q.mine === q.right ? Check : X} size={16} /></i><span><small>{q.q}</small><b>{q.a[q.right!]}</b></span></li>)}</ol>{v.done.length > 1 && <ul className="ms-quem" aria-label={t('Quem já respondeu')}>{v.done.map((d) => <li key={d.person.id}><Avatar who={d.person} size={40} /><small>{firstName(d.person.name)}</small><b>{t('{n} de 5', { n: d.n })}</b></li>)}</ul>}</>;
  return <><Passos g={g} at={at} /><h3 className="ms-ask" key={at}>{k.q}</h3><div className="ms-respostas" data-dada={k.mine !== undefined || undefined}>{k.a.map((a, n) => <button key={a} type="button" disabled={k.mine !== undefined || go.isPending} data-certa={k.right === n || undefined} data-errada={(k.mine === n && k.right !== n) || undefined} onClick={() => go.mutate({ id, n: at, pick: n })}><i aria-hidden>{k.right === n ? <Icon as={Check} size={18} /> : k.mine === n && k.right !== undefined ? <Icon as={X} size={18} /> : 'ABCD'[n]}</i>{a}</button>)}</div>
    {k.mine !== undefined && <button type="button" className="jg-botao" onClick={() => setAt(at + 1)}>{at < 4 ? t('Seguinte') : t('Ver como correu')}</button>}</>;
}
