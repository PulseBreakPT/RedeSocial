import * as stylex from '@stylexjs/stylex';
import { Circle, Pause, RefreshCw, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { t } from '../lib/i18n';
import { effects, through } from '../lib/efeitos';
import { canJoin } from '../lib/montagem';
import { camera, canListen, listen, record, type Caption } from '../lib/media';
import { span } from '../lib/util';
import { c } from '../theme/tokens.stylex';
import { Button, Icon, IconButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Chips, Line, Stack, Switch, Text } from '../ui/kit';
import { show } from '../ui/modal';

const s = stylex.create({
  box: { position: 'relative', overflow: 'hidden', borderRadius: 16, backgroundColor: '#111111', aspectRatio: '3/4', maxHeight: '56dvh', marginInline: 'auto', width: '100%' }, round: { aspectRatio: '1', width: 'min(100%, 320px)', borderRadius: '50%' }, roundLive: { left: '50%', translate: '-50% 0', top: 16 }, audio: { aspectRatio: '3/1', display: 'grid', placeItems: 'center', color: '#ffffff', fontSize: 31, fontWeight: 700, fontVariantNumeric: 'tabular-nums' },
  view: { width: '100%', height: '100%', objectFit: 'cover' }, mirror: { transform: 'scaleX(-1)' }, /** Continua a tocar por baixo da tela, que vai buscar-lhe a imagem. */ away: { position: 'absolute', inset: 0, opacity: 0 }, live: { position: 'absolute', top: 12, left: 12, display: 'flex', alignItems: 'center', gap: 8, paddingBlock: 4, paddingInline: 12, borderRadius: 99, backgroundColor: '#14171fd9', color: '#ffffff', fontSize: 14, fontWeight: 600 }, dot: { color: c.danger }, line: { position: 'absolute', insetInline: 14, bottom: 14, textAlign: 'center', color: '#ffffff', fontSize: 16, fontWeight: 600, textShadow: '0 1px 6px #000' }, count: { position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#ffffff', fontSize: 95, fontWeight: 700 },
});
const MAX = 180, NOTE = 60;
export const openRecorder = (kind: 'video' | 'audio', onDone: (file: File, captions: Caption[]) => void, round?: boolean) => show((close) => <Recorder kind={kind} round={round} onDone={onDone} onClose={close} />);
/** Grava com a câmara ou o microfone. As legendas escrevem-se sozinhas enquanto falas, onde o navegador sabe ouvir. */
export function Recorder({ kind, round, onDone, onClose }: { kind: 'video' | 'audio'; /** Um recado: redondo, até um minuto, sem efeitos nem legendas. */ round?: boolean | undefined; onDone: (file: File, captions: Caption[]) => void; onClose: () => void }) {
  const view = useRef<HTMLVideoElement>(null), stream = useRef<MediaStream>(undefined), run = useRef<ReturnType<typeof record> & { quiet?: () => void }>(undefined), tela = useRef<HTMLCanvasElement>(null), fx = useRef(''), [effect, setEffect] = useState(''), [held, setHeld] = useState(false), lines = useRef<Caption[]>([]), [front, setFront] = useState(true), [error, setError] = useState(''), [ready, setReady] = useState(false), [on, setOn] = useState(false), [secs, setSecs] = useState(0), [wait, setWait] = useState(0), [words, setWords] = useState(false), [line, setLine] = useState('');
  useEffect(() => { let live = true; setReady(false); void camera(kind === 'video' ? { audio: true, video: { facingMode: front ? 'user' : 'environment', width: { ideal: round ? 640 : 1080 }, height: { ideal: round ? 640 : 1440 } } } : { audio: true }).then((m) => { if (!live) return m.getTracks().forEach((k) => k.stop()); stream.current = m; if (view.current) view.current.srcObject = m; setReady(true); }, (e: Error) => setError(e.message)); return () => { live = false; run.current?.quiet?.(); stream.current?.getTracks().forEach((k) => k.stop()); }; }, [kind, front]);
  // A tela só trabalha com um efeito escolhido: sem ele, grava-se a câmara tal como vem.
  const drawn = !!effect && kind === 'video'; fx.current = effect;
  useEffect(() => { if (!drawn || !view.current || !tela.current) return; return through(view.current, tela.current, () => fx.current); }, [drawn]);
  const hold = () => { const r = run.current; if (!r) return; if (held) r.resume(); else r.pause(); setHeld(!held); };
  const stop = async () => { const r = run.current; if (!r) return; run.current = undefined; setOn(false); setHeld(false); r.quiet?.(); const file = await r.stop(); onDone(file, lines.current); onClose(); };
  useEffect(() => { if (!on) return; const k = setInterval(() => { const n = run.current?.secs() ?? 0; setSecs(n); if (n >= (round ? NOTE : MAX)) void stop(); }, 250); return () => clearInterval(k); }, [on]);
  const start = async () => { for (let n = kind === 'video' ? 3 : 0; n > 0; n--) { setWait(n); await new Promise((r) => setTimeout(r, 800)); } setWait(0); if (!stream.current?.active) return; let from = 0; lines.current = []; const picture = fx.current && tela.current?.captureStream(30), source = picture ? new MediaStream([...picture.getVideoTracks(), ...stream.current.getAudioTracks()]) : stream.current, rec = record(source, kind, round ? 1_000_000 : undefined), now = () => rec.secs(), quiet = words ? listen((text, final) => { setLine(text); if (final && text) { lines.current.push({ at: from, to: now(), text }); from = now(); } }) : undefined; run.current = { ...rec, ...(quiet && { quiet }) }; setOn(true); };
  return (
    <Dialog title={round ? t('Gravar um recado') : kind === 'video' ? t('Gravar vídeo') : t('Gravar áudio')} onClose={onClose} foot={on ? <><Button icon={held ? Circle : Pause} onClick={hold}>{held ? t('Continuar a gravar') : t('Pausa')}</Button><Button variant="primary" icon={Square} onClick={stop}>{round ? t('Parar e enviar') : t('Parar e usar')}</Button></> : <Button variant="primary" icon={Circle} disabled={!ready || wait > 0} onClick={start}>{t('Gravar')}</Button>}>
      <Stack>
        {error ? <Text>{error}</Text> : <div {...stylex.props(s.box, kind === 'audio' && s.audio, round && s.round)}>{kind === 'video' ? <video ref={view} autoPlay muted playsInline {...stylex.props(s.view, front && s.mirror, drawn && s.away)} /> : span(secs)}{drawn && <canvas ref={tela} role="img" aria-label={t('Câmara com o efeito {e}', { e: t(effects().find(([k]) => k === effect)?.[1] ?? '') })} {...stylex.props(s.view, front && s.mirror)} />}{on && kind === 'video' && <span {...stylex.props(s.live, round && s.roundLive)}><Icon as={Circle} size={12} filled style={s.dot} />{held ? t('Em pausa, {n}', { n: span(secs) }) : span(secs)}</span>}{wait > 0 && <span {...stylex.props(s.count)}>{wait}</span>}{line && on && <p {...stylex.props(s.line)}>{line}</p>}</div>}
        {kind === 'video' && !round && !error && canJoin() && wait === 0 && (!on || drawn) && <Chips row label={t('Efeitos')} value={effect} onChange={setEffect} options={[...(on ? [] : [['', t('Sem efeito')] as const]), ...effects().map(([k, name]) => [k, t(name)] as const)]} />}
        {!on && !error && <Line between>{round ? <Text kind="muted">{t('Até um minuto. Segue assim que parares.')}</Text> : canListen() ? <Switch label={t('Legendas automáticas')} hint={t('Se o reconhecimento local estiver disponível, converte a fala em texto neste aparelho. As legendas acompanham o ficheiro se o usares.')} checked={words} onChange={setWords} /> : <Text kind="muted">{t('Até 3 minutos. Podes escrever legendas depois.')}</Text>}{kind === 'video' && <IconButton label={t('Trocar de câmara')} icon={RefreshCw} onClick={() => setFront(!front)} />}</Line>}
      </Stack>
    </Dialog>
  );
}
