// Ver um vídeo em conjunto numa chamada. O servidor guarda em que segundo ia e a que horas: cada aparelho acerta-se por aí.
import * as stylex from '@stylexjs/stylex';
import { Clapperboard, ListPlus, Pause, Play, SkipForward, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Post, Room } from '../../core/types';
import { fire, useGetIf, usePages } from '../api/queries';
import { useTrack } from '../lib/audio';
import { t } from '../lib/i18n';
import { borrowed } from '../lib/mini';
import { clip, firstName, span } from '../lib/util';
import { bp } from '../theme/tokens.stylex';
import { Avatar, Button, Empty, IconButton } from '../ui/controls';
import { Segments } from '../ui/Segments';
import { Dialog } from '../ui/Dialog';
import { Row, Stack, Text } from '../ui/kit';
import { Follow, Still } from '../ui/media';
import { useMediaUrl } from '../ui/media-url';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';
import { beat, Words } from './Words';

const s = stylex.create({
  tile: { position: 'relative', gridColumn: '1 / -1', gridRow: 'span 2', display: 'grid', gridTemplateRows: 'minmax(0, 1fr) auto auto', overflow: 'hidden', borderRadius: 16, backgroundColor: '#000000', color: '#ffffff' }, stage: { position: 'relative', minHeight: 0, display: 'grid', placeItems: 'center' }, video: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain' }, words: { position: 'absolute', inset: 0, overflow: 'hidden' },
  bar: { display: 'flex', alignItems: 'center', gap: 8, paddingBlock: 6, paddingInline: 10, backgroundColor: '#171a21' }, text: { flexGrow: 1, minWidth: 0, fontSize: 13, lineHeight: 1.35, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: { default: 'block', [bp.phone]: 'none' } }, range: { flexGrow: 2, minWidth: 60, height: 28, accentColor: '#ffffff' }, time: { fontSize: 13, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', flexShrink: 0 }, tool: { color: '#ffffff', backgroundColor: { default: 'transparent', ':hover': '#ffffff2e' } }, tap: { position: 'absolute', bottom: 16 }, up: { paddingBlock: 8, paddingInline: 12, backgroundColor: '#171a21', color: '#dfe3eb', fontSize: 13, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: '#2b2f3a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, none: { padding: 24, textAlign: 'center', color: '#dfe3eb' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 12 }, pick: { display: 'grid', gap: 8, textAlign: 'left', borderRadius: 16, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: 'currentColor', outlineOffset: 3 }, face: { display: 'block', position: 'relative', aspectRatio: '3 / 4', borderRadius: 16, overflow: 'hidden', backgroundColor: '#171a21' }, by: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 },
});
type Watch = NonNullable<Room['watch']>;
/** Hora a que cada estado chegou a este aparelho. Vive fora da peça: minimizar a chamada não atrasa o vídeo. */
const came = new WeakMap<Watch, number>();
const where = (w: Watch) => { if (!came.has(w)) came.set(w, Date.now()); return w.pos + (w.playing ? (Date.now() - came.get(w)!) / 1000 : 0); };

export function Together({ room }: { room: Room }) {
  const w = room.watch!, p = w.post, m = p?.words ? undefined : p?.media.find((k) => k.kind === 'video'), src = useMediaUrl(m?.id ?? ''), video = useRef<HTMLVideoElement>(null), [now, setNow] = useState(() => where(w)), [stuck, setStuck] = useState(false), [drag, setDrag] = useState<number>();
  const from = m?.from ?? 0, ms = beat(p?.music), len = p?.words ? (p.words.lines.length * ms) / 1000 : Math.max(0.1, (m?.to ?? m?.dur ?? 0) - from), over = !p?.words && now >= len, on = w.playing && !over, lent = p && borrowed(p), send = (o: { playing?: boolean; pos?: number }) => fire('watchTogether', { id: room.id, playing: o.playing ?? w.playing, pos: Math.max(0, Math.min(36_000, o.pos ?? where(w))) });
  useTrack(p?.words ? p.music : undefined, on);
  useEffect(() => { setNow(where(w)); if (!w.playing) return; const k = setInterval(() => setNow(where(w)), 250); return () => clearInterval(k); }, [w]);
  // Só salta quando a diferença se nota: acertos pequenos dariam soluços.
  useEffect(() => { const v = video.current; if (!v || !src) return; const want = from + Math.min(len, where(w)); if (Math.abs(v.currentTime - want) > (on ? 0.8 : 0.1)) v.currentTime = want; if (on && v.paused) void v.play().then(() => setStuck(false), () => setStuck(true)); else if (!on && !v.paused) v.pause(); }, [w, src, on, now, from, len]);
  // Quando acaba e há mais na fila, segue o próximo. Todos os aparelhos avisam; o servidor só conta o primeiro.
  // A hora lê-se outra vez no efeito: ao trocar de vídeo, `now` ainda é o do anterior.
  const full = p?.words ? len * 2 : len, sent = useRef(''); useEffect(() => { if (where(w) < full || !w.playing || !p || !w.next.length || sent.current === p.id) return; sent.current = p.id; fire('queueTogether', { id: room.id, do: 'seguir', post: p.id }); }, [now >= full, w, p, room.id]);
  const shown = p?.words ? now % len : Math.min(now, len);
  return <div {...stylex.props(s.tile)}>
    <div {...stylex.props(s.stage)}>{!p ? <p {...stylex.props(s.none)}>{t('Não podes ver este vídeo. Pede a quem o escolheu que o troque.')}</p> : p.words ? <div {...stylex.props(s.words)}><Words words={p.words} music={p.music} playing={on} at={Math.floor((now * 1000) / ms)} small />{lent && <Follow m={lent} on={on} />}</div> : src && <><video ref={video} src={src} playsInline muted={!!lent} aria-label={m?.alt || t('Vídeo')} {...stylex.props(s.video)} />{lent && <Follow m={lent} on={on} />}</>}{stuck && on && <Button variant="primary" icon={Play} style={s.tap} onClick={() => void video.current?.play().then(() => setStuck(false), () => {})}>{t('Toca para ver')}</Button>}</div>
    <div {...stylex.props(s.bar)}>{p && <><IconButton label={on ? t('Pausa para todos') : t('Continuar para todos')} icon={on ? Pause : Play} style={s.tool} onClick={() => send(over ? { playing: true, pos: 0 } : { playing: !on })} /><span {...stylex.props(s.text)}><strong>{p.author.name}</strong>, {t('escolhido por {name}', { name: firstName(w.by.name) })}</span><input type="range" aria-label={t('Posição, para todos')} min={0} max={len} step={0.1} value={drag ?? shown} onChange={(e) => setDrag(Number(e.target.value))} onPointerUp={() => { if (drag !== undefined) send({ pos: drag }); setDrag(undefined); }} onKeyUp={() => { if (drag !== undefined) send({ pos: drag }); setDrag(undefined); }} {...stylex.props(s.range)} /><span {...stylex.props(s.time)}>{span(drag ?? shown)}</span></>}{p && w.next.length > 0 && <IconButton label={t('Passar ao próximo')} icon={SkipForward} style={s.tool} onClick={() => fire('queueTogether', { id: room.id, do: 'seguir', post: p.id })} />}<IconButton label={t('Trocar de vídeo ou juntar à fila')} icon={Clapperboard} style={s.tool} onClick={() => openTogether(room.id)} /><IconButton label={t('Parar de ver')} icon={X} style={s.tool} onClick={() => fire('watchTogether', { id: room.id, playing: false, pos: 0, stop: true })} /></div>
    {w.next[0] && <div {...stylex.props(s.up)}>{t('A seguir: {name}', { name: w.next[0].author.name })}{w.next.length > 1 && ` +${w.next.length - 1}`}</div>}
  </div>;
}
export const openTogether = (room: string) => show((close) => <Choose room={room} onClose={close} />);
function Choose({ room, onClose }: { room: string; onClose: () => void }) {
  const { data: r } = useGetIf(true, 'getRoom', { id: room }), next = r?.watch?.next ?? [], [how, setHow] = useState<'ja' | 'fila'>(r?.watch ? 'fila' : 'ja'), queue = !!r?.watch && how === 'fila';
  const q = usePages('getShorts', {}), posts = q.data?.pages.flatMap((p) => p.items), pick = (p: Post) => { if (queue) return fire('queueTogether', { id: room, do: next.some((k) => k.id === p.id) ? 'tirar' : 'juntar', post: p.id }); fire('watchTogether', { id: room, post: p.id, playing: true, pos: 0 }); onClose(); };
  return <Dialog title={t('Ver um vídeo em conjunto')} onClose={onClose}><Stack><Text kind="muted">{t('Toca para todos ao mesmo tempo. Qualquer pessoa pode parar, continuar ou trocar.')}</Text>{r?.watch && <Segments label={t('O que fazer com o vídeo')} value={how} onChange={setHow} options={[['fila', t('Pôr na fila'), ListPlus], ['ja', t('Ver já'), Play]]} />}{next.length > 0 && <Stack gap={4}><Text kind="strong">{t('A seguir')}</Text><ul>{next.map((k, i) => <Row key={k.id} lead={<Avatar who={k.author} size={40} />} title={`${i + 1}. ${k.author.name}`} sub={clip(k.text || k.words?.lines.join(' ') || t('Vídeo'), 50)}><IconButton label={t('Tirar da fila o vídeo de {name}', { name: k.author.name })} icon={X} onClick={() => fire('queueTogether', { id: room, do: 'tirar', post: k.id })} /></Row>)}</ul></Stack>}{!posts ? <RowsSkeleton /> : !posts.length ? <Empty icon={Clapperboard} title={t('Ainda não há vídeos')} /> : <div {...stylex.props(s.grid)}>{posts.map((p) => { const m = p.media.find((k) => k.kind === 'video'); return <button key={p.id} type="button" aria-pressed={queue ? next.some((k) => k.id === p.id) : undefined} aria-label={t(queue ? 'Pôr na fila o vídeo de {name}: {text}' : 'Ver o vídeo de {name}: {text}', { name: p.author.name, text: clip(p.text || p.words?.lines.join(' ') || '', 60) })} onClick={() => pick(p)} {...stylex.props(s.pick)}><span {...stylex.props(s.face)}>{p.words ? <Words words={p.words} playing={false} small bare /> : m && <Still m={m} />}</span><span {...stylex.props(s.by)}><Avatar who={p.author} size={24} />{firstName(p.author.name)}{queue && next.some((k) => k.id === p.id) && `, ${t('na fila')}`}</span></button>; })}</div>}{q.hasNextPage && <Button disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>{t('Mostrar mais')}</Button>}</Stack></Dialog>;
}
