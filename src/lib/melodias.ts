// As notas das músicas do Lusorae, tocadas no aparelho. São todas nossas: não há gravações nem direitos de outros.
import { note } from './audio';

interface Track { chords: number[][]; bass: number[]; wave: OscillatorType; drum: string; soft?: boolean }
export const NOTES: Record<string, Track> = {
  pulso: { chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], bass: [33, 29, 36, 31], wave: 'sawtooth', drum: 'x.-.x.-.x.-.x.--' },
  manha: { chords: [[60, 64, 67], [57, 60, 64], [65, 69, 72], [55, 59, 62]], bass: [36, 33, 41, 31], wave: 'triangle', drum: 'x...-...x...-...', soft: true },
  passos: { chords: [[62, 65, 69], [60, 64, 67], [58, 62, 65], [60, 64, 67]], bass: [38, 36, 34, 36], wave: 'square', drum: 'x-.-x-.-x-.-x-x-', soft: true },
  noite: { chords: [[57, 60, 64, 67], [53, 57, 60, 64], [50, 53, 57, 60], [52, 56, 59, 62]], bass: [33, 29, 26, 28], wave: 'sine', drum: 'x.......-.......', soft: true },
  feira: { chords: [[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 67]], bass: [36, 41, 43, 36], wave: 'square', drum: 'x.-.x.-.x.-.x-x-' },
  chuva: { chords: [[59, 62, 66], [55, 59, 62], [57, 61, 64], [54, 57, 61]], bass: [35, 31, 33, 30], wave: 'triangle', drum: '--.-.--.-.-.--.-', soft: true },
  mare: { chords: [[62, 66, 69], [59, 62, 66], [55, 59, 62], [57, 61, 64]], bass: [38, 35, 31, 33], wave: 'sine', drum: 'x..-..x.x..-....', soft: true },
  linha: { chords: [[60, 63, 67], [56, 60, 63], [63, 67, 70], [58, 62, 65]], bass: [36, 32, 39, 34], wave: 'sawtooth', drum: 'x.-.x.-.x.-.x.-.' },
  varanda: { chords: [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]], bass: [29, 28, 26, 24], wave: 'triangle', drum: 'x..-x...x..-....', soft: true },
  neon: { chords: [[64, 67, 71], [60, 64, 67], [67, 71, 74], [62, 66, 69]], bass: [40, 36, 43, 38], wave: 'square', drum: 'x---x---x---x-x-' },
  areia: { chords: [[57, 60, 64], [62, 65, 69], [55, 59, 62], [60, 64, 67]], bass: [33, 38, 31, 36], wave: 'triangle', drum: 'x..x..x.-..x..x.' },
  silencio: { chords: [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65]], bass: [24, 33, 29, 31], wave: 'sine', drum: '................', soft: true },
  corrida: { chords: [[59, 62, 66], [55, 59, 62], [62, 66, 69], [57, 61, 64]], bass: [35, 31, 38, 33], wave: 'sawtooth', drum: 'x.-.x.-.x.-.x---' },
  cartas: { chords: [[65, 69, 72], [62, 65, 69], [58, 62, 65], [60, 64, 67]], bass: [41, 38, 34, 36], wave: 'square', drum: 'x...-..xx...-...', soft: true },
};
function hit(a: AudioContext, out: AudioNode, kind: string, at: number, soft?: boolean) { if (kind === 'x') { const o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(120, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.12); g.gain.setValueAtTime(soft ? 0.35 : 0.6, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.22); o.connect(g).connect(out); o.start(at); o.stop(at + 0.25); } else { const len = 0.05, b = a.createBuffer(1, a.sampleRate * len, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; const s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6000; g.gain.value = soft ? 0.06 : 0.12; s.buffer = b; s.connect(f).connect(g).connect(out); s.start(at); } }
/** Toca em ciclo até se chamar a função devolvida. */
export function play(a: AudioContext, id: string, bpm: number): () => void {
  const m = NOTES[id]; if (!m) return () => {}; const out = a.createGain(); out.gain.value = 0.32; out.connect(a.destination); const step = 60 / bpm / 4; let n = 0, next = a.currentTime + 0.05;
  const plan = () => { while (next < a.currentTime + 0.3) { const bar = Math.floor(n / 16) % m.chords.length, k = n % 16, chord = m.chords[bar]!; hit(a, out, m.drum[k]!, next, m.soft); if (k === 0) chord.forEach((c) => note(a, out, m.wave, c, next, step * 14, m.wave === 'sawtooth' || m.wave === 'square' ? 0.05 : 0.12, 900)); if (k % 8 === 0 || k === 10) note(a, out, 'triangle', m.bass[bar]!, next, step * 5, 0.32, 500); if (k % 4 === 2 && bar % 2) note(a, out, 'sine', chord[k % chord.length]! + 12, next, step * 3, 0.08); n++; next += step; } };
  plan(); const timer = setInterval(plan, 100); return () => { clearInterval(timer); out.gain.linearRampToValueAtTime(0, a.currentTime + 0.15); setTimeout(() => out.disconnect(), 400); };
}
