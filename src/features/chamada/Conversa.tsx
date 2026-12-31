// A conversa de um direto: ao lado no computador, por cima da imagem no telemóvel. As regras são as mesmas nos dois sítios.
import { ArrowDown, Ban, Check, CircleHelp, Flag, Pin, PinOff, SendHorizontal, Trash2 } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { Room } from '../../../core/types';
import { useDo, useMe } from '../../api/queries';
import { t } from '../../lib/i18n';
import { Avatar, Icon, IconButton } from '../../ui/controls';
import { Menu, type Items, Text } from '../../ui/kit';
import { Segments } from '../../ui/Segments';
import { INK } from '../ink';
import { openReport } from '../Report';
import './direto.css';

type SaidLine = Room['lines'][number]; export type Which = 'tudo' | 'perguntas';
export const asksOf = (room: Room) => room.lines.filter((l) => l.ask);
export const openAsks = (room: Room) => asksOf(room).filter((l) => !l.done).length;
/** Denunciar a conta é diferente de denunciar a sala ou um comentário individual. Nunca anexar automaticamente texto de diretos privados à denúncia da conta. */
const safety = (room: Room, on: boolean, me: string, who: Room['host']) => on && !room.ended && who.id !== me ? [
  { label: t('Denunciar esta pessoa'), icon: Flag, danger: true, run: () => openReport('pessoa', who.id, who) },
  { label: t('Afastar ou bloquear'), icon: Ban, run: () => void import('../care-extras').then(m => m.openKeepAway(who)) },
] : [];

/** Quem escreveu, a fala e o que se pode fazer com ela. */
function Said({ room, l, on }: { room: Room; l: SaidLine; on: boolean }) {
  const me = useMe(), lead = room.lead ?? room.host.id === me.id, cut = useDo('dropLine'), pin = useDo('pinLine'), done = useDo('answerLine'), safe = safety(room, on, me.id, l.who);
  const items: Items = [lead && l.ask && { label: l.done ? t('Marcar por responder') : t('Marcar como respondida'), icon: Check, run: () => done.mutate({ id: room.id, line: l.id, on: !l.done }) }, lead && { label: t('Pôr no topo'), icon: Pin, run: () => pin.mutate({ id: room.id, line: l.id }) }, (lead || l.who.id === me.id) && { label: t('Apagar este comentário'), icon: Trash2, danger: true, run: () => cut.mutate({ id: room.id, line: l.id }) }, ...safe];
  return <div className="dr-linha" data-pergunta={l.ask ? l.done ? 'feita' : 'aberta' : undefined}><Avatar who={l.who} size={28} /><span><b>{l.who.id === me.id ? t('Tu') : l.who.name}{l.who.id === room.host.id && <em>{t('anfitrião')}</em>}{l.ask && <em><Icon as={l.done ? Check : CircleHelp} size={13} />{l.done ? t('respondida') : t('pergunta')}</em>}</b> {l.text}</span>{items.some(Boolean) && <Menu label={t('Opções da mensagem de {name}', { name: l.who.name })} size={16} items={items} />}</div>;
}
/** Fica no fim enquanto se está no fim. Quem subiu para ler não é arrastado: diz-se quantas chegaram. */
export function Lines({ room, on, view, empty }: { room: Room; on: boolean; view: Which; empty?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), end = useRef(true), seen = useRef(0), [fresh, setFresh] = useState(0), all = room.lines, list = view === 'perguntas' ? [...asksOf(room)].sort((a, b) => Number(!!a.done) - Number(!!b.done)) : all, last = all.at(-1)?.id;
  const down = () => { const el = box.current; if (el) el.scrollTop = el.scrollHeight; end.current = true; setFresh(0); };
  useLayoutEffect(() => { if (view === 'perguntas') { if (box.current) box.current.scrollTop = 0; return; } const news = Math.max(0, all.length - seen.current); seen.current = all.length; if (end.current) down(); else setFresh((n) => n + Math.max(1, news)); }, [last, view]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="dr-rolo"><div ref={box} role="log" className="dr-linhas" onScroll={(e) => { const el = e.currentTarget; end.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; if (end.current && fresh) setFresh(0); }}>{list.length ? list.map((l) => <Said key={l.id} room={room} l={l} on={on} />) : empty}</div>{fresh > 0 && view === 'tudo' && <button type="button" className="dr-novas" onClick={down}><Icon as={ArrowDown} size={16} />{fresh === 1 ? t('1 comentário novo') : t('{n} comentários novos', { n: fresh })}</button>}</div>;
}
/** A frase que quem abriu deixou à vista. */
export function Pinned({ room, on }: { room: Room; on: boolean }) {
  const me = useMe(), lead = room.lead ?? room.host.id === me.id, pin = useDo('pinLine'); if (!room.pin) return null; const safe = safety(room, on, me.id, room.pin.who);
  return <div className="dr-topo-fixo"><Icon as={Pin} size={16} /><span><b>{room.pin.who.name}</b> {room.pin.text}</span>{safe.length > 0 && <Menu label={t('Opções da mensagem fixada de {name}', { name: room.pin.who.name })} items={safe} />}{lead && <IconButton label={t('Tirar do topo')} icon={PinOff} size={18} onClick={() => pin.mutate({ id: room.id })} />}</div>;
}
/** Com o modo lento ligado, quantos segundos faltam para se poder escrever outra vez. */
export function waitFor(room: Pick<Room, 'slow' | 'lines' | 'lead'>, me: string, now: number) { if (!room.slow || room.lead) return 0; const last = room.lines.reduce((n, l) => (l.who.id === me ? Math.max(n, l.at) : n), 0); return Math.max(0, Math.ceil((last + room.slow * 1000 - now) / 1000)); }
export function Say({ room, on, children }: { room: Room; on: boolean; children?: ReactNode }) {
  const me = useMe(), [text, setText] = useState(''), [asking, setAsking] = useState(false), say = useDo('sayInRoom'), [, tick] = useState(0), left = waitFor(room, me.id, Date.now()), quiet = !!room.hush?.includes(me.id);
  useEffect(() => { if (!left) return; const k = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(k); }, [left > 0]);
  // O que se escreveu só desaparece quando chegou: se o servidor recusar, volta ao campo.
  const go = (e: FormEvent) => { e.preventDefault(); const said = text.trim(), ask = asking; if (!said || left) return; setText(''); setAsking(false); say.mutate({ id: room.id, text: said, ...(ask && { ask: true }) }, { onError: () => { setText((now) => now || said); setAsking(ask); } }); };
  const hint = quiet ? t('Não podes comentar agora') : left ? t('Podes escrever daqui a {n} s', { n: left }) : asking ? t('Escreve a tua pergunta') : t('Escrever no direto');
  return <form onSubmit={go} className="dr-dizer" data-pergunta={asking ? '' : undefined}><span className="dr-campo"><IconButton label={asking ? t('Escrever uma mensagem normal') : t('Fazer uma pergunta')} icon={CircleHelp} aria-pressed={asking} disabled={!on} onClick={() => setAsking(!asking)} /><input aria-label={asking ? t('Escreve a tua pergunta') : t('Escrever no direto')} placeholder={hint} maxLength={300} disabled={!on || quiet} enterKeyHint="send" value={text} onChange={(e) => setText(e.target.value)} />{(text.trim() || !children) && <IconButton type="submit" label={t('Enviar')} icon={SendHorizontal} disabled={!on || !text.trim() || left > 0} />}</span>{!text.trim() && children}</form>;
}
/** Conversa ao lado do direto. As perguntas ficam marcadas, para nenhuma se perder no meio do resto. */
export function Talk({ room, on }: { room: Room; on: boolean }) {
  const [view, setView] = useState<Which>('tudo'), asks = asksOf(room).length, open = openAsks(room);
  return <section aria-label={t('Conversa do direto')} className="dr-conversa" style={INK}>
    <Pinned room={room} on={on} />
    {asks > 0 && <div className="dr-filtro"><Segments label={t('O que mostrar')} value={view} onChange={setView} options={[['tudo', t('Tudo')], ['perguntas', open ? t('Perguntas ({n})', { n: open }) : t('Perguntas')]]} /></div>}
    <Lines room={room} on={on} view={asks ? view : 'tudo'} empty={<Text kind="muted">{on ? t('Ainda ninguém escreveu. Diz olá.') : t('Ainda ninguém escreveu.')}</Text>} />
    {!!room.slow && <p className="dr-lento">{t('Modo lento: um comentário a cada {n} segundos.', { n: room.slow })}</p>}
    <Say room={room} on={on} />
  </section>;
}
