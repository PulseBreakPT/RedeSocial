// Música e sons feitos aqui, com osciladores. Não há gravações: por isso não há direitos de autor a pagar.
import { useEffect, useSyncExternalStore } from 'react';
import { feel } from './touch';

let ctx: AudioContext | undefined, muted = true; const ears = new Set<() => void>();
const audio = () => { ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume(); return ctx; };
export const setMuted = (v: boolean) => { muted = v; ears.forEach((l) => l()); };
export const useMuted = () => useSyncExternalStore((l) => { ears.add(l); return () => ears.delete(l); }, () => muted);

interface Track { name: string; bpm: number; chords: number[][]; bass: number[]; wave: OscillatorType; drum: string; soft?: boolean }
// Notas MIDI. `drum`: x bombo, - prato, . silêncio, em semicolcheias.
export const TRACKS: Record<string, Track> = {
  pulso: { name: 'Pulso', bpm: 112, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], bass: [33, 29, 36, 31], wave: 'sawtooth', drum: 'x.-.x.-.x.-.x.--' },
  manha: { name: 'Manhã', bpm: 84, chords: [[60, 64, 67], [57, 60, 64], [65, 69, 72], [55, 59, 62]], bass: [36, 33, 41, 31], wave: 'triangle', drum: 'x...-...x...-...', soft: true },
  passos: { name: 'Passos', bpm: 98, chords: [[62, 65, 69], [60, 64, 67], [58, 62, 65], [60, 64, 67]], bass: [38, 36, 34, 36], wave: 'square', drum: 'x-.-x-.-x-.-x-x-', soft: true },
  noite: { name: 'Noite', bpm: 68, chords: [[57, 60, 64, 67], [53, 57, 60, 64], [50, 53, 57, 60], [52, 56, 59, 62]], bass: [33, 29, 26, 28], wave: 'sine', drum: 'x.......-.......', soft: true },
  feira: { name: 'Feira', bpm: 126, chords: [[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 67]], bass: [36, 41, 43, 36], wave: 'square', drum: 'x.-.x.-.x.-.x-x-' },
  chuva: { name: 'Chuva', bpm: 74, chords: [[59, 62, 66], [55, 59, 62], [57, 61, 64], [54, 57, 61]], bass: [35, 31, 33, 30], wave: 'triangle', drum: '--.-.--.-.-.--.-', soft: true },
};
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
function note(a: AudioContext, out: AudioNode, wave: OscillatorType, n: number, at: number, len: number, gain: number, cut = 1800) { const o = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter(); o.type = wave; o.frequency.value = hz(n); f.frequency.value = cut; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0005, at + len); o.connect(f).connect(g).connect(out); o.start(at); o.stop(at + len + 0.05); }
function hit(a: AudioContext, out: AudioNode, kind: string, at: number, soft?: boolean) { if (kind === 'x') { const o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(120, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.12); g.gain.setValueAtTime(soft ? 0.35 : 0.6, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.22); o.connect(g).connect(out); o.start(at); o.stop(at + 0.25); } else { const len = 0.05, b = a.createBuffer(1, a.sampleRate * len, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; const s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6000; g.gain.value = soft ? 0.06 : 0.12; s.buffer = b; s.connect(f).connect(g).connect(out); s.start(at); } }
/** Toca em ciclo até se chamar a função devolvida. */
export function playTrack(id: string): () => void {
  const m = TRACKS[id]; if (!m || typeof AudioContext === 'undefined') return () => {}; const a = audio(), out = a.createGain(); out.gain.value = 0.32; out.connect(a.destination); const step = 60 / m.bpm / 4; let n = 0, next = a.currentTime + 0.05;
  const plan = () => { while (next < a.currentTime + 0.3) { const bar = Math.floor(n / 16) % m.chords.length, k = n % 16, chord = m.chords[bar]!; hit(a, out, m.drum[k]!, next, m.soft); if (k === 0) chord.forEach((c) => note(a, out, m.wave, c, next, step * 14, m.wave === 'sawtooth' || m.wave === 'square' ? 0.05 : 0.12, 900)); if (k % 8 === 0 || k === 10) note(a, out, 'triangle', m.bass[bar]!, next, step * 5, 0.32, 500); if (k % 4 === 2 && bar % 2) note(a, out, 'sine', chord[k % chord.length]! + 12, next, step * 3, 0.08); n++; next += step; } };
  plan(); const timer = setInterval(plan, 100); return () => { clearInterval(timer); out.gain.linearRampToValueAtTime(0, a.currentTime + 0.15); setTimeout(() => out.disconnect(), 400); };
}
/** Música de fundo enquanto `on` for verdade e o som estiver ligado. */
export function useTrack(id: string | undefined, on: boolean) { const off = useMuted(); useEffect(() => (id && on && !off ? playTrack(id) : undefined), [id, on, off]); }

const chirp = (list: [number, number][], gain = 0.12) => { try { const a = audio(); let at = a.currentTime + 0.01; for (const [n, len] of list) { note(a, a.destination, 'sine', n, at, len * 1.6, gain, 4000); at += len; } } catch { /* sem som */ } };
export const sounds = { message: () => chirp([[79, 0.07], [84, 0.1]]), sent: () => chirp([[72, 0.05]], 0.05), notice: () => chirp([[76, 0.1], [81, 0.14]]), leave: () => chirp([[67, 0.1], [60, 0.16]]), join: () => chirp([[60, 0.1], [67, 0.16]]) };
/** Toque de chamada, até parar. */
export function ring() { const go = () => chirp([[76, 0.14], [79, 0.14], [84, 0.24]], 0.16); go(); const k = setInterval(go, 1900); feel('chamada'); return () => clearInterval(k); }
