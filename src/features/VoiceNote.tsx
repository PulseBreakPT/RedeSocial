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
import { still } from '../ui/motion';

const s = stylex.create({
  bar: { flexGrow: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: { default: 8, [bp.phone]: 2 } }, live: { flexGrow: 1, flexBasis: 0, minWidth: 0, display: 'flex', alignItems: 'center', gap: 12, minHeight: 44, paddingInline: 14, borderRadius: 99, backgroundColor: c.inset, fontVariantNumeric: 'tabular-nums', fontWeight: 600, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden' }, dot: { width: 10, height: 10, flexShrink: 0, borderRadius: '50%', backgroundColor: c.danger }, held: { opacity: 0.3 },
  wave: { flexGrow: 1, flexBasis: 0, minWidth: 0, width: '100%', height: 30, color: c.link }, one: { width: 40, height: 40, flexShrink: 0, display: 'grid', placeItems: 'center', borderRadius: '50%', fontSize: 14, fontWeight: 700, color: c.muted, backgroundColor: { default: 'transparent', ':hover': c.hover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link }, oneRing: { display: 'grid', placeItems: 'center', width: 24, height: 24, borderRadius: '50%', borderWidth: 2, borderStyle: 'dotted', borderColor: 'currentColor', fontSize: 12 }, oneOn: { color: c.link, backgroundColor: c.soft }, send: { backgroundColor: { default: c.solid, ':hover': c.solidHover }, color: c.onSolid, borderRadius: '50%' },
});
const BAR = 3, GAP = 2, EVERY = 70;
/** A onda desenha a voz enquanto se fala: a última barra responde em cada imagem e as outras andam para trás. Sem movimento, muda quatro vezes por segundo. */
function LiveWave({ node, on, levels }: { node: AnalyserNode | undefined; on: boolean; levels: number[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current, g = el?.getContext('2d'); if (!el || !g) return; const buf = new Uint8Array(node?.fftSize ?? 512), k = devicePixelRatio || 1; let frame = 0, now = 0, peak = 0, last = performance.now(), drawn = 0;
    const paint = (shift: number) => { const w = el.clientWidth, h = el.clientHeight; if (el.width !== Math.round(w * k)) { el.width = Math.round(w * k); el.height = Math.round(h * k); } g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); g.fillStyle = getComputedStyle(el).color; const all = on ? [...levels, now] : levels; for (let i = all.length - 1, x = w - BAR; i >= 0 && x > -BAR; i--) { const tall = Math.max(3, all[i]! * h), at = i === all.length - 1 ? x : x - shift + (BAR + GAP); g.globalAlpha = Math.min(1, 0.35 + at / w); g.beginPath(); g.roundRect(at, (h - tall) / 2, BAR, tall, 1.5); g.fill(); x -= BAR + GAP; } };
    if (!on) return paint(0);
    const run = (t: number) => { frame = requestAnimationFrame(run); let top = 0; if (node) { node.getByteTimeDomainData(buf); for (const b of buf) top = Math.max(top, Math.abs(b - 128)); } const loud = Math.min(1, top / 64) ** 0.8; now += (loud - now) * (loud > now ? 0.55 : 0.16); peak = Math.max(peak, now); if (t - last >= EVERY) { levels.push(peak); if (levels.length > 160) levels.shift(); peak = 0; last = t; } if (still()) { if (t - drawn > 250) { drawn = t; paint(0); } } else paint(((t - last) / EVERY) * (BAR + GAP)); };
    frame = requestAnimationFrame(run); return () => cancelAnimationFrame(frame);
  }, [node, on, levels]);
  return <canvas ref={ref} aria-hidden {...stylex.props(s.wave)} />;
}
interface Run { rec: ReturnType<typeof record>; quiet?: () => void; stream: MediaStream; words: string[]; meter: AudioContext | undefined; node: AnalyserNode | undefined }
export function VoiceNote({ busy, once: canOnce, onLive, onDone }: { busy: boolean; once: boolean; /** Enquanto se grava, o resto da barra dá-lhe o lugar. */ onLive: (on: boolean) => void; onDone: (f: File, dur: number, words: string, once: boolean) => void }) {
  const run = useRef<Run>(undefined), [state, setState] = useState<'nada' | 'grava' | 'pausa'>('nada'), [secs, setSecs] = useState(0), levels = useRef<number[]>([]), [once, setOnce] = useState(false), heard = useRef<HTMLAudioElement>(undefined), [playing, setPlaying] = useState(false);
  const hush = () => { heard.current?.pause(); heard.current = undefined; setPlaying(false); };
  const end = async (keep: boolean) => { const r = run.current; if (!r) return; run.current = undefined; hush(); r.quiet?.(); const f = await r.rec.stop(), dur = r.rec.secs(), only = once; r.stream.getTracks().forEach((k) => k.stop()); void r.meter?.close(); setState('nada'); levels.current = []; setSecs(0); setOnce(false); if (!keep) return; if (dur < 0.7) toast(t('Foi tão curtinha que não a apanhámos. Fala e volta a tocar para enviar.')); else onDone(f, dur, r.words.join(' '), only); };
  const last = useRef(end); last.current = end; useEffect(() => () => { void last.current(false); }, []); useEffect(() => onLive(state !== 'nada'), [state !== 'nada']);
  useEffect(() => { if (state !== 'grava') return; const k = setInterval(() => { const r = run.current; if (!r) return; const n = r.rec.secs(); setSecs(n); if (n > 600) return void last.current(true); }, 120); return () => clearInterval(k); }, [state]);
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
  return <div {...stylex.props(s.bar)}><IconButton label={t('Deitar fora a gravação')} icon={Trash2} bad onClick={() => void end(false)} />
    <span role="status" aria-label={state === 'grava' ? t('A gravar') : t('Em pausa')} {...stylex.props(s.live)}><i aria-hidden {...stylex.props(s.dot, state === 'pausa' && s.held)} />{span(secs)}<LiveWave node={run.current?.node} on={state === 'grava'} levels={levels.current} /></span>
    {state === 'pausa' && <IconButton label={playing ? t('Parar de ouvir') : t('Ouvir antes de enviar')} icon={playing ? Pause : Play} onClick={() => void hear()} />}<IconButton label={state === 'grava' ? t('Fazer pausa') : t('Continuar a gravar')} icon={state === 'grava' ? Pause : Mic} onClick={rest} />
    {canOnce && <button type="button" aria-pressed={once} aria-label={t('Só se pode ouvir uma vez')} data-dica={t('Ouvir uma só vez')} onClick={() => { if (!once) toast(t('Esta só se pode ouvir uma vez.')); setOnce(!once); }} {...stylex.props(s.one, once && s.oneOn)}><span {...stylex.props(s.oneRing)}>1</span></button>}<IconButton label={t('Enviar mensagem de voz')} icon={SendHorizontal} style={s.send} onClick={() => void end(true)} /></div>;
}
