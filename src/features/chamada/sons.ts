// Os sons da mesa, feitos com osciladores e ruído. Não há gravações: por isso não há direitos de autor a pagar.
import type { Som } from './mesa';

type At = BaseAudioContext;
interface Env { at: number; len: number; gain: number; /** Quanto demora a chegar ao máximo. */ rise?: number }
/** Um volume que sobe e se apaga. */
function fade(a: At, out: AudioNode, { at, len, gain, rise = 0.005 }: Env) { const g = a.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(gain, at + rise); g.gain.exponentialRampToValueAtTime(0.0001, at + len); g.connect(out); return g; }
function tone(a: At, out: AudioNode, hz: number, e: Env, wave: OscillatorType = 'sine', slide?: [number, number][]) { const o = a.createOscillator(); o.type = wave; o.frequency.setValueAtTime(hz, e.at); for (const [to, when] of slide ?? []) o.frequency.exponentialRampToValueAtTime(to, e.at + when); o.connect(fade(a, out, e)); o.start(e.at); o.stop(e.at + e.len + 0.05); return o; }
function noise(a: At, out: AudioNode, e: Env, kind: BiquadFilterType, hz: number, q = 1) {
  const n = Math.ceil(a.sampleRate * (e.len + 0.05)), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = a.createBufferSource(), f = a.createBiquadFilter(); s.buffer = b; f.type = kind; f.frequency.value = hz; f.Q.value = q; s.connect(f).connect(fade(a, out, e)); s.start(e.at);
}
/** Uma corda dedilhada (Karplus-Strong): um sopro de ruído que se vai apagando a dar voltas. */
function pluck(a: At, out: AudioNode, hz: number, at: number, gain: number, len = 1.6) {
  const n = Math.ceil(a.sampleRate * len), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0), turn = Math.max(2, Math.round(a.sampleRate / hz));
  for (let i = 0; i < n; i++) d[i] = i < turn ? Math.random() * 2 - 1 : 0.4985 * (d[i - turn]! + d[i - turn + 1]!);
  const s = a.createBufferSource(); s.buffer = b; s.connect(fade(a, out, { at, len, gain, rise: 0.002 })); s.start(at);
}
const bell = (a: At, out: AudioNode, hz: number, at: number, len: number, gain: number) => ([[0.5, 0.5, 1], [1, 1, 0.8], [1.19, 0.5, 0.7], [1.5, 0.35, 0.5], [2, 0.5, 0.45], [2.74, 0.25, 0.3], [4.07, 0.15, 0.18]] as const).forEach(([k, g, l]) => tone(a, out, hz * k, { at, len: len * l, gain: gain * g, rise: 0.003 }));

const SONS: Record<Som, (a: At, out: AudioNode, at: number) => void> = {
  sino: (a, out, at) => { bell(a, out, 392, at, 2.6, 0.22); bell(a, out, 330, at + 0.9, 2.8, 0.2); },
  galo: (a, out, at) => {
    const mouth = a.createBiquadFilter(); mouth.type = 'bandpass'; mouth.frequency.value = 1500; mouth.Q.value = 1.4; mouth.connect(out);
    // Có-có-ró-cóóó: três curtas e uma comprida, que sobe e depois cai.
    for (const [t, len, hz, slide] of [[0, 0.16, 520, [[760, 0.08]]], [0.2, 0.16, 600, [[820, 0.08]]], [0.4, 0.24, 700, [[1000, 0.16]]], [0.68, 0.95, 900, [[1180, 0.2], [1060, 0.55], [560, 0.92]]]] as [number, number, number, [number, number][]][]) { tone(a, mouth, hz, { at: at + t, len, gain: 0.5, rise: 0.02 }, 'sawtooth', slide); tone(a, mouth, hz * 1.01, { at: at + t, len, gain: 0.25, rise: 0.02 }, 'square', slide.map(([h, w]) => [h * 1.01, w])); }
  },
  // Lá menor e mi, com as cordas aos pares, como na guitarra portuguesa.
  guitarra: (a, out, at) => [440, 523.25, 659.25, 880, 783.99, 659.25, 830.61, 659.25, 880].forEach((hz, i) => { const t = at + i * 0.14 + (i === 8 ? 0.12 : 0); pluck(a, out, hz, t, 0.3); pluck(a, out, hz * 1.004, t + 0.012, 0.22); }),
  bombo: (a, out, at) => [0, 0.42, 0.84, 1.05, 1.26].forEach((t, i) => { const gain = i === 3 ? 0.5 : 0.8; tone(a, out, 130, { at: at + t, len: 0.42, gain }, 'sine', [[48, 0.14]]); noise(a, out, { at: at + t, len: 0.05, gain: gain * 0.35 }, 'lowpass', 900); }),
  palmas: (a, out, at) => { for (let i = 0; i < 46; i++) { const t = (i / 46) * 1.9 + Math.random() * 0.05; noise(a, out, { at: at + t, len: 0.05 + Math.random() * 0.04, gain: 1.6 * (1 - (t / 2.1) ** 3), rise: 0.002 }, 'bandpass', 900 + Math.random() * 1300, 1.3); } },
  apito: (a, out, at) => [[0, 0.16], [0.24, 0.16], [0.48, 0.7]].forEach(([t, len]) => {
    const pea = a.createOscillator(), deep = a.createGain(), g = a.createGain(), o = a.createOscillator(), s = at + t!, e = s + len!; o.frequency.value = 2700; pea.frequency.value = 38; deep.gain.value = 130; pea.connect(deep).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.2, s + 0.015); g.gain.setValueAtTime(0.2, e - 0.04); g.gain.exponentialRampToValueAtTime(0.0001, e); o.connect(g).connect(out); for (const k of [o, pea]) { k.start(s); k.stop(e + 0.05); } noise(a, out, { at: s, len: len!, gain: 0.05, rise: 0.01 }, 'bandpass', 2700, 2);
  }),
  eletrico: (a, out, at) => [0, 0.2, 0.62, 0.82].forEach((t) => ([[1, 1], [2.32, 0.5], [3.9, 0.22]] as const).forEach(([k, g]) => tone(a, out, 1480 * k, { at: at + t, len: 0.7, gain: 0.2 * g, rise: 0.002 }))),
  foguete: (a, out, at) => {
    tone(a, out, 500, { at, len: 1, gain: 0.07, rise: 0.5 }, 'sine', [[2100, 0.95]]); noise(a, out, { at, len: 1, gain: 0.09, rise: 0.6 }, 'highpass', 2500);
    tone(a, out, 110, { at: at + 1.05, len: 0.6, gain: 0.8 }, 'sine', [[38, 0.4]]); noise(a, out, { at: at + 1.05, len: 0.9, gain: 0.6 }, 'lowpass', 700); for (let i = 0; i < 16; i++) noise(a, out, { at: at + 1.25 + Math.random() * 0.9, len: 0.04, gain: 0.12, rise: 0.002 }, 'highpass', 3000);
  },
};
/** O último que tocou cala-se quando entra outro: dez toques seguidos não fazem uma barulheira. */
let last: GainNode | undefined;
export function tocar(a: At, to: AudioNode, k: Som) {
  const at = a.currentTime + 0.02; if (last && last.context === a) last.gain.setTargetAtTime(0, a.currentTime, 0.04);
  const out = a.createGain(); out.gain.value = 0.5; out.connect(to); last = out; SONS[k](a, out, at);
}
