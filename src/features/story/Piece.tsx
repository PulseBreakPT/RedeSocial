// Os autocolantes e o texto de uma história. Medem-se em `em`, e um `em` é uma fatia da largura da tela.
import { AlarmClock, BellRing, Check, CirclePlus, Link2, MapPin, Music, X } from 'lucide-react';
import { memo, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import type { Story } from '../../../core/types';
import { useDo } from '../../api/queries';
import { TRACKS } from '../../lib/audio';
import { locale, t } from '../../lib/i18n';
import { calm, plural } from '../../lib/util';
import { Avatar, Icon } from '../../ui/controls';
import { Photo } from '../../ui/media';
import { Rich } from '../../ui/Rich';
import { Gif } from '../Words';
import { loadFont, textLook, TUNE } from './looks';
import { feel } from '../../lib/touch';
import { wary } from '../../ui/wary';

export type Shown = Story['stickers'][number];
/** Só na história a sério é que se responde; ao criar, os toques são para arrastar. */
export interface Live { story: string; mine: boolean; onBusy: (on: boolean) => void; /** Já com os resultados, que só se mostram a quem respondeu. */ onAnswer: (k: Shown) => void; onJoin: (k: Shown) => void; onChain: (k: Shown) => void }

const ENTER = ['', 'escreve', 'salta', 'sobe', 'pulsa', 'onda'];
export function TextPiece({ k }: { k: Shown }) {
  loadFont(k.font); const { box, ink } = textLook(k), move = calm() ? '' : ENTER[k.move ?? 0]!, letters = move === 'escreve' || move === 'onda'; let n = 0;
  return <p className={`h-texto ${move && `h-${move}`}`} style={{ ...box, maxWidth: `calc(88cqw / ${Math.min(4, k.size ?? 1)})` }}>{letters && <span className="h-sr">{k.text}</span>}<span style={ink} aria-hidden={letters || undefined}>{letters ? k.text.split(/(\s+)/).map((w, i) => (/^\s*$/.test(w) ? w : <span key={i} className="h-palavra">{[...w].map((c, j) => <i key={j} style={{ animationDelay: `${n++ * (move === 'onda' ? 60 : 48)}ms` }}>{c}</i>)}</span>)) : <Rich text={k.text} inherit />}</span></p>;
}
function useAnswer(k: Shown, live: Live | undefined) { const go = useDo('answerSticker'); return (answer: string, undo: () => void) => go.mutate({ id: live!.story, sticker: k.id, answer }, { onSuccess: (x) => live!.onAnswer(x), onError: undo }); }
function useNow(on: boolean) { const [now, set] = useState(Date.now); useEffect(() => { if (!on) return; const i = setInterval(() => set(Date.now()), 1000); return () => clearInterval(i); }, [on]); return now; }
/** A capa de uma música, com o disco a sair dela. */
export const Vinyl = ({ k }: { k: string }) => <span aria-hidden className="h-capa" style={{ '--m': TUNE[k] ?? 262 } as CSSProperties}><i className="h-disco" /><b><Icon as={Music} size={16} /></b></span>;
const two = (n: number) => String(n).padStart(2, '0');

function Count({ k, live }: { k: Shown; live: Live | undefined }) {
  const now = useNow(true), left = Math.max(0, Math.floor(((k.at ?? 0) - now) / 1000)), d = Math.floor(left / 86400), h = Math.floor((left % 86400) / 3600), m = Math.floor((left % 3600) / 60), cells: [number, string][] = d ? [[d, t('dias')], [h, t('horas')], [m, t('min')]] : [[h, t('horas')], [m, t('min')], [left % 60, t('seg')]];
  const go = useAnswer(k, live), [on, setOn] = useState(k.mine === 'sim'), flip = () => { setOn(!on); go(on ? 'nao' : 'sim', () => setOn(on)); };
  return <><strong className="h-titulo">{k.text || t('Está quase!')}</strong>{left ? <span className="h-conta">{cells.map(([v, label]) => <span key={label}><b>{two(v)}</b>{label}</span>)}</span> : <strong className="h-agora">{t('É agora!')}</strong>}
    {live && !live.mine && left > 0 && <button type="button" className="h-acao" aria-pressed={on} onClick={flip}><Icon as={on ? BellRing : AlarmClock} size={16} />{on ? t('Combinado, avisamos-te') : t('Lembrar-me')}</button>}{live?.mine && !!k.tally?.n && <small>{plural(k.tally.n, 'pessoa quer ser lembrada', 'pessoas querem ser lembradas')}</small>}</>;
}
function Poll({ k, live }: { k: Shown; live: Live | undefined }) {
  const go = useAnswer(k, live), [sent, setSent] = useState(k.mine), quiz = k.kind === 'quiz', open = !!sent || !!live?.mine, all = Object.values(k.tally ?? {}).reduce((a, b) => a + b, 0) + (sent && !k.mine ? 1 : 0), won = quiz && sent !== undefined && k.right !== undefined && k.options?.[k.right] === sent;
  // Com duas opções, cada lado ocupa a parte que ganhou, sem apertar as palavras do outro.
  const count = (o: string) => (k.tally?.[o] ?? 0) + (sent === o && k.mine !== o ? 1 : 0) - (k.mine === o && sent !== o ? 1 : 0), duo = !quiz && k.options?.length === 2, share = (i: number) => (duo && open && all ? Math.min(66, Math.max(34, (count(k.options![i]!) / all) * 100)) : 50);
  const give = (o: string) => { const was = sent; setSent(o); go(o, () => setSent(was)); feel('toque'); };
  return <>{k.text && <strong className={quiz ? 'h-topo' : 'h-titulo'}>{k.text}</strong>}<span className="h-opcoes" data-duas={duo || undefined} style={duo ? { gridTemplateColumns: `${share(0)}fr ${share(1)}fr` } : undefined}>{k.options?.map((o, i) => {
    const n = count(o), pct = all ? `${Math.round((n / all) * 100)}%` : '', told = quiz && open && k.right !== undefined, right = told && i === k.right, wrong = told && sent === o && !right;
    return <button key={i} type="button" className="h-opcao" disabled={!live || live.mine || (quiz && !!sent)} aria-pressed={sent === o} data-certa={right || undefined} data-errada={wrong || undefined} onClick={() => give(o)} style={{ '--parte': (open && pct) || '0%' } as CSSProperties}>{quiz && <span className="h-letra">{right ? <Icon as={Check} size={14} /> : wrong ? <Icon as={X} size={14} /> : 'ABCD'[i]}</span>}<span>{o}</span>{open && pct && <b>{pct}</b>}</button>;
  })}</span>{won && !calm() && <span aria-hidden className="h-festa">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}</span>}{won && <span role="status" className="h-sr">{t('Acertaste!')}</span>}</>;
}
function Slide({ k, live }: { k: Shown; live: Live | undefined }) {
  const go = useAnswer(k, live), had = k.mine === undefined ? undefined : Number(k.mine), [v, setV] = useState(had ?? (live?.mine ? k.tally?.media ?? 0 : 0)), [done, setDone] = useState(had !== undefined || !!live?.mine), [drag, setDrag] = useState(false);
  const give = () => { setDrag(false); live?.onBusy(false); if (done || !live) return; setDone(true); go(String(v), () => setDone(false)); feel('certo'); };
  return <>{k.text && <strong className="h-titulo">{k.text}</strong>}<span className="h-regua" data-arrasta={drag || undefined} style={{ '--v': live ? v : 32 } as CSSProperties}><i className="h-cheio" />{done && !!k.tally?.n && !live?.mine && <i className="h-media" style={{ left: `${k.tally.media}%` }} />}<span aria-hidden className="h-bola">{k.emoji ?? '😍'}</span>
    {live && <input type="range" min={0} max={100} aria-label={k.text || t('Escala')} aria-valuetext={`${v}%`} value={v} disabled={done} onChange={(e) => setV(Number(e.target.value))} onPointerDown={() => { setDrag(true); live.onBusy(true); }} onPointerUp={give} onPointerCancel={() => { setDrag(false); live.onBusy(false); }} onKeyUp={(e) => { if (e.key === 'Enter') give(); }} />}</span>
    {done && !!k.tally?.n && <small role="status">{live?.mine ? t('Média de {n}% em {v}', { n: k.tally.media!, v: plural(k.tally.n, 'resposta', 'respostas') }) : t('A média está nos {n}%', { n: k.tally.media! })}</small>}</>;
}
function Ask({ k, live }: { k: Shown; live: Live | undefined }) {
  const go = useAnswer(k, live), [text, setText] = useState(''), [sent, setSent] = useState(k.mine);
  return <><strong className="h-titulo">{k.text || t('Pergunta-me o que quiseres')}</strong>{live?.mine ? <span className="h-caixa">{plural(k.tally?.n ?? 0, 'resposta', 'respostas')}</span> : sent !== undefined ? <span className="h-caixa" role="status">{t('Respondeste: {text}', { text: sent })}</span> : live ? <form onSubmit={(e) => { e.preventDefault(); const answer = text.trim(); if (!answer) return; setSent(answer); live.onBusy(false); go(answer, () => setSent(undefined)); }}><input className="h-caixa" aria-label={k.text || t('A tua resposta')} placeholder={t('Escreve aqui…')} enterKeyHint="send" value={text} maxLength={200} onFocus={() => live.onBusy(true)} onBlur={() => live.onBusy(false)} onChange={(e) => setText(e.target.value)} />{text.trim() && <button type="submit" className="h-acao">{t('Enviar')}</button>}</form> : <span className="h-caixa">{t('Escreve aqui…')}</span>}</>;
}
function Clock({ k }: { k: Shown }) {
  const d = new Date(k.at ?? Date.now()), h = d.getHours(), m = d.getMinutes(), skin = k.skin ?? 0, full = d.toLocaleString(locale, { dateStyle: 'long', timeStyle: 'short' });
  if (skin === 1) return <span className="h-relogio" role="img" aria-label={full}>{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ rotate: `${i * 30}deg` }} />)}<b style={{ rotate: `${(h % 12) * 30 + m / 2}deg` }} /><b style={{ rotate: `${m * 6}deg` }} /></span>;
  if (skin === 2) return <span className="h-data" role="img" aria-label={full}><b>{d.getDate()}</b><span>{d.toLocaleDateString(locale, { month: 'long' })}<br />{d.toLocaleDateString(locale, { weekday: 'long' })}</span></span>;
  return <span className="h-horas" data-liso={skin === 3 || undefined} role="img" aria-label={full}><b>{two(h)}</b><b>{two(m)}</b></span>;
}
const chip = (icon: ReactNode, text: ReactNode) => <span className="h-chip">{icon}<span>{text}</span></span>;

/** `live` liga as respostas. Sem ele, desenha-se só. */
export const Piece = memo(function Piece({ k, live }: { k: Shown; live?: Live }) {
  const card = (cls: string, inner: ReactNode) => <div className={`h-cartao ${cls}`} data-estilo={k.skin || undefined}>{inner}</div>, tag = (icon: ReactNode, text: ReactNode) => <div data-tipo={k.kind} data-estilo={k.skin || undefined} className="h-etiqueta">{chip(icon, text)}</div>;
  switch (k.kind) {
    case 'texto': return <TextPiece k={k} />;
    case 'emoji': return <span className="h-emoji" role="img" aria-label={k.text}>{k.text}</span>;
    case 'sondagem': return card('', <Poll k={k} live={live} />);
    case 'quiz': return card('h-quiz', <Poll k={k} live={live} />);
    case 'escala': return card('h-escala', <Slide k={k} live={live} />);
    case 'pergunta': return card('h-postal', <Ask k={k} live={live} />);
    case 'contagem': return card('', <Count k={k} live={live} />);
    case 'resposta': return card('h-resposta', <><span className="h-topo">{k.note || t('Pergunta-me o que quiseres')}</span><strong className="h-titulo">{k.text}</strong></>);
    case 'junta': return card('h-junta', <>{!!k.faces?.length && (live ? <button type="button" className="h-caras" aria-label={t('Ver o que já juntaram')} onClick={() => live.onChain(k)}>{k.faces.map((p) => <Avatar key={p.id} who={p} size={32} />)}</button> : <span className="h-caras">{k.faces.map((p) => <Avatar key={p.id} who={p} size={32} />)}</span>)}<strong className="h-titulo">{k.text}</strong>{live && !!k.joined && k.joined > 1 && <button type="button" className="h-ver" onClick={() => live.onChain(k)}>{t('{n} pessoas já juntaram', { n: k.joined })}</button>}{live && !live.mine ? <button type="button" className="h-acao" onClick={() => live.onJoin(k)}><Icon as={CirclePlus} size={17} />{t('Junta o teu')}</button> : <span className="h-acao"><Icon as={CirclePlus} size={17} />{t('Junta o teu')}</span>}</>);
    case 'link': { const label = k.text || k.url?.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]?.slice(0, 40) || t('Ligação'); return live ? <a href={k.url} target="_blank" rel="noopener noreferrer nofollow" {...wary(k.url ?? '')} data-estilo={k.skin || undefined} className="h-etiqueta">{chip(<Icon as={Link2} />, label)}</a> : tag(<Icon as={Link2} />, label); }
    case 'mencao': return tag(null, <Rich text={k.text.startsWith('@') ? k.text : `@${k.text}`} inherit />);
    case 'tema': return tag(null, <Rich text={`#${k.text.replace(/^#/, '')}`} inherit />);
    case 'local': if (!k.skin) loadFont(2); return tag(<Icon as={MapPin} />, k.text);
    case 'hora': return <Clock k={k} />;
    case 'tempo': return tag(<span aria-hidden>{k.emoji}</span>, <><b>{k.note}</b> {k.text}</>);
    case 'gif': return k.gif ? <div className="h-gif"><Gif gif={k.gif} fluid /></div> : null;
    case 'foto': return k.media ? <div className="h-foto" data-estilo={k.skin || undefined}><Photo id={k.media.id} alt={k.media.alt ?? ''} lazy={false} /></div> : null;
    case 'musica': { const name = t(TRACKS[k.text]?.name ?? 'Música'), disc = <span aria-hidden className="h-disco"><Icon as={Music} size={16} /></span>; return k.skin === 2 ? <span className="h-so" role="img" aria-label={name}>{disc}</span> : <div className="h-musica" data-estilo={k.skin || undefined}><Vinyl k={k.text} /><span><b>{name}</b><small>{t('Música do Lusorae')}</small></span><span aria-hidden className="h-barras"><i /><i /><i /><i /></span></div>; }
  }
});
