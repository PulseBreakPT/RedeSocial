// Gravar uma mensagem de voz: faz-se pausa, ouve-se antes de enviar e escolhe-se se só se ouve uma vez.
import * as stylex from '@stylexjs/stylex';
import { Mic, Pause, Play, SendHorizontal, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { t } from '../lib/i18n';
import { camera, canListen, listen, record } from '../lib/media';
import { span } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { IconButton } from '../ui/controls';
import { toast } from '../ui/toast';

const s = stylex.create({
  bar: { flexGrow: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: { default: 6, [bp.phone]: 2 } }, live: { flexGrow: 1, flexBasis: 0, minWidth: 0, display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, paddingInline: 14, borderRadius: 22, backgroundColor: c.inset, fontVariantNumeric: 'tabular-nums', fontWeight: 650, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden' }, dot: { width: 10, height: 10, flexShrink: 0, borderRadius: '50%', backgroundColor: c.danger }, held: { opacity: 0.3 },
  wave: { flexGrow: 1, flexBasis: 0, minWidth: 0, height: 26, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 2, overflow: 'hidden' }, tick: (h: string) => ({ width: 3, flexShrink: 0, height: h, borderRadius: 2, backgroundColor: c.muted }), one: { width: 40, height: 40, flexShrink: 0, display: 'grid', placeItems: 'center', borderRadius: '50%', fontSize: 14, fontWeight: 750, color: c.muted, backgroundColor: { default: 'transparent', ':hover': c.hover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link }, oneRing: { display: 'grid', placeItems: 'center', width: 24, height: 24, borderRadius: '50%', borderWidth: 2, borderStyle: 'dotted', borderColor: 'currentColor', fontSize: 12 }, oneOn: { color: c.link, backgroundColor: c.soft }, send: { backgroundColor: { default: c.solid, ':hover': c.solidHover }, color: c.onSolid, borderRadius: '50%' },
});
interface Run { rec: ReturnType<typeof record>; quiet?: () => void; stream: MediaStream; words: string[]; meter: AudioContext | undefined; node: AnalyserNode | undefined }
export function VoiceNote({ busy, once: canOnce, onLive, onDone }: { busy: boolean; once: boolean; /** Enquanto se grava, o resto da barra dá-lhe o lugar. */ onLive: (on: boolean) => void; onDone: (f: File, dur: number, words: string, once: boolean) => void }) {
  const run = useRef<Run>(undefined), [state, setState] = useState<'nada' | 'grava' | 'pausa'>('nada'), [secs, setSecs] = useState(0), [levels, setLevels] = useState<number[]>([]), [once, setOnce] = useState(false), heard = useRef<HTMLAudioElement>(undefined), [playing, setPlaying] = useState(false);
  const hush = () => { heard.current?.pause(); heard.current = undefined; setPlaying(false); };
  const end = async (keep: boolean) => { const r = run.current; if (!r) return; run.current = undefined; hush(); r.quiet?.(); const f = await r.rec.stop(), dur = r.rec.secs(), only = once; r.stream.getTracks().forEach((k) => k.stop()); void r.meter?.close(); setState('nada'); setLevels([]); setSecs(0); setOnce(false); if (!keep) return; if (dur < 0.7) toast(t('Foi demasiado curta. Fala e volta a tocar para enviar.')); else onDone(f, dur, r.words.join(' '), only); };
  const last = useRef(end); last.current = end; useEffect(() => () => { void last.current(false); }, []); useEffect(() => onLive(state !== 'nada'), [state !== 'nada']);
  useEffect(() => { if (state !== 'grava') return; const buf = new Uint8Array(256), k = setInterval(() => { const r = run.current; if (!r) return; const n = r.rec.secs(); setSecs(n); if (n > 600) return void last.current(true); let top = 0; if (r.node) { r.node.getByteTimeDomainData(buf); for (const b of buf) top = Math.max(top, Math.abs(b - 128)); } setLevels((l) => [...l.slice(-59), Math.min(1, top / 70)]); }, 120); return () => clearInterval(k); }, [state]);
  const start = async () => {
    try {
      const stream = await camera({ audio: { echoCancellation: true, noiseSuppression: true } }), words: string[] = [], quiet = canListen() ? listen((x, final) => { if (final && x) words.push(x); }) : undefined; let meter: AudioContext | undefined, node: AnalyserNode | undefined;
      try { meter = new AudioContext(); node = meter.createAnalyser(); node.fftSize = 512; meter.createMediaStreamSource(stream).connect(node); } catch { /* sem medidor: grava na mesma */ }
      run.current = { rec: record(stream, 'audio'), stream, words, meter, node, ...(quiet && { quiet }) }; setState('grava');
    } catch (e) { toast((e as Error).message); }
  };
  const rest = () => { const r = run.current; if (!r) return; if (state === 'grava') { r.rec.pause(); setState('pausa'); } else { hush(); r.rec.resume(); setState('grava'); } };
  const hear = async () => { if (playing) return hush(); const r = run.current; if (!r) return; const url = URL.createObjectURL(await r.rec.peek()), a = new Audio(url); heard.current = a; a.onended = () => { hush(); URL.revokeObjectURL(url); }; void a.play().then(() => setPlaying(true), () => { hush(); toast(t('Não deu para ouvir aqui. Podes enviar na mesma.')); }); };
  if (state === 'nada') return <IconButton label={t('Gravar mensagem de voz')} icon={Mic} disabled={busy} onClick={() => void start()} />;
  return <div {...stylex.props(s.bar)}><IconButton label={t('Deitar fora a gravação')} icon={Trash2} onClick={() => void end(false)} />
    <span role="status" aria-label={state === 'grava' ? t('A gravar') : t('Em pausa')} {...stylex.props(s.live)}><i aria-hidden {...stylex.props(s.dot, state === 'pausa' && s.held)} />{span(secs)}<span aria-hidden {...stylex.props(s.wave)}>{levels.map((l, i) => <i key={i} {...stylex.props(s.tick(`${Math.round(14 + l * 86)}%`))} />)}</span></span>
    {state === 'pausa' && <IconButton label={playing ? t('Parar de ouvir') : t('Ouvir antes de enviar')} icon={playing ? Pause : Play} onClick={() => void hear()} />}<IconButton label={state === 'grava' ? t('Fazer pausa') : t('Continuar a gravar')} icon={state === 'grava' ? Pause : Mic} onClick={rest} />
    {canOnce && <button type="button" aria-pressed={once} aria-label={t('Só se pode ouvir uma vez')} title={t('Só se pode ouvir uma vez')} onClick={() => setOnce(!once)} {...stylex.props(s.one, once && s.oneOn)}><span {...stylex.props(s.oneRing)}>1</span></button>}<IconButton label={t('Enviar mensagem de voz')} icon={SendHorizontal} style={s.send} onClick={() => void end(true)} /></div>;
}
