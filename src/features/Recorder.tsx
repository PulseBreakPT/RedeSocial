import * as stylex from '@stylexjs/stylex';
import { Circle, RefreshCw, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { t } from '../lib/i18n';
import { camera, canListen, listen, record, type Caption } from '../lib/media';
import { span } from '../lib/util';
import { c } from '../theme/tokens.stylex';
import { Button, Icon, IconButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Line, Stack, Switch, Text } from '../ui/kit';
import { show } from '../ui/modal';

const s = stylex.create({
  box: { position: 'relative', overflow: 'hidden', borderRadius: 16, backgroundColor: '#111111', aspectRatio: '3/4', maxHeight: '56dvh', marginInline: 'auto', width: '100%' }, audio: { aspectRatio: '3/1', display: 'grid', placeItems: 'center', color: '#ffffff', fontSize: 31, fontWeight: 700, fontVariantNumeric: 'tabular-nums' },
  view: { width: '100%', height: '100%', objectFit: 'cover' }, mirror: { transform: 'scaleX(-1)' }, live: { position: 'absolute', top: 12, left: 12, display: 'flex', alignItems: 'center', gap: 8, paddingBlock: 4, paddingInline: 12, borderRadius: 99, backgroundColor: '#191919d9', color: '#ffffff', fontSize: 14, fontWeight: 600 }, dot: { color: c.danger }, line: { position: 'absolute', insetInline: 14, bottom: 14, textAlign: 'center', color: '#ffffff', fontSize: 16, fontWeight: 600, textShadow: '0 1px 6px #000' }, count: { position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#ffffff', fontSize: 95, fontWeight: 700 },
});
const MAX = 180;
export const openRecorder = (kind: 'video' | 'audio', onDone: (file: File, captions: Caption[]) => void) => show((close) => <Recorder kind={kind} onDone={onDone} onClose={close} />);
/** Grava com a câmara ou o microfone. As legendas escrevem-se sozinhas enquanto falas, onde o navegador sabe ouvir. */
export function Recorder({ kind, onDone, onClose }: { kind: 'video' | 'audio'; onDone: (file: File, captions: Caption[]) => void; onClose: () => void }) {
  const view = useRef<HTMLVideoElement>(null), stream = useRef<MediaStream>(undefined), run = useRef<{ stop: () => Promise<File>; quiet?: () => void; at: number }>(undefined), lines = useRef<Caption[]>([]), [front, setFront] = useState(true), [error, setError] = useState(''), [ready, setReady] = useState(false), [on, setOn] = useState(false), [secs, setSecs] = useState(0), [wait, setWait] = useState(0), [words, setWords] = useState(false), [line, setLine] = useState('');
  useEffect(() => { let live = true; setReady(false); void camera(kind === 'video' ? { audio: true, video: { facingMode: front ? 'user' : 'environment', width: { ideal: 1080 }, height: { ideal: 1440 } } } : { audio: true }).then((m) => { if (!live) return m.getTracks().forEach((k) => k.stop()); stream.current = m; if (view.current) view.current.srcObject = m; setReady(true); }, (e: Error) => setError(e.message)); return () => { live = false; run.current?.quiet?.(); stream.current?.getTracks().forEach((k) => k.stop()); }; }, [kind, front]);
  const stop = async () => { const r = run.current; if (!r) return; run.current = undefined; setOn(false); r.quiet?.(); const file = await r.stop(); onDone(file, lines.current); onClose(); };
  useEffect(() => { if (!on) return; const k = setInterval(() => { const n = (Date.now() - run.current!.at) / 1000; setSecs(n); if (n >= MAX) void stop(); }, 250); return () => clearInterval(k); }, [on]);
  const start = async () => { for (let n = kind === 'video' ? 3 : 0; n > 0; n--) { setWait(n); await new Promise((r) => setTimeout(r, 800)); } setWait(0); if (!stream.current?.active) return; let from = 0; const at = Date.now(), now = () => (Date.now() - at) / 1000; lines.current = []; const rec = record(stream.current, kind), quiet = words ? listen((text, final) => { setLine(text); if (final && text) { lines.current.push({ at: from, to: now(), text }); from = now(); } }) : undefined; run.current = { ...rec, at, ...(quiet && { quiet }) }; setOn(true); };
  return (
    <Dialog title={kind === 'video' ? t('Gravar vídeo') : t('Gravar áudio')} onClose={onClose} foot={on ? <Button variant="primary" icon={Square} onClick={stop}>{t('Parar e usar')}</Button> : <Button variant="primary" icon={Circle} disabled={!ready || wait > 0} onClick={start}>{t('Gravar')}</Button>}>
      <Stack>
        {error ? <Text>{error}</Text> : <div {...stylex.props(s.box, kind === 'audio' && s.audio)}>{kind === 'video' ? <video ref={view} autoPlay muted playsInline {...stylex.props(s.view, front && s.mirror)} /> : span(secs)}{on && kind === 'video' && <span {...stylex.props(s.live)}><Icon as={Circle} size={12} filled style={s.dot} />{span(secs)}</span>}{wait > 0 && <span {...stylex.props(s.count)}>{wait}</span>}{line && on && <p {...stylex.props(s.line)}>{line}</p>}</div>}
        {!on && !error && <Line between>{canListen() ? <Switch label={t('Legendas automáticas')} hint={t('Se o reconhecimento local estiver disponível, converte a fala em texto neste aparelho. As legendas acompanham o ficheiro se o usares.')} checked={words} onChange={setWords} /> : <Text kind="muted">{t('Até 3 minutos. Podes escrever legendas depois.')}</Text>}{kind === 'video' && <IconButton label={t('Trocar de câmara')} icon={RefreshCw} onClick={() => setFront(!front)} />}</Line>}
      </Stack>
    </Dialog>
  );
}
