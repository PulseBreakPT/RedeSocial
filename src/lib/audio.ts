// Música e sons feitos aqui, com osciladores. Não há gravações: por isso não há direitos de autor a pagar.
import { useEffect, useSyncExternalStore } from 'react';
import { feel } from './touch';

let ctx: AudioContext | undefined, muted = true; const ears = new Set<() => void>();
export const audio = () => { ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume(); return ctx; };
export const setMuted = (v: boolean) => { muted = v; ears.forEach((l) => l()); };
export const useMuted = () => useSyncExternalStore((l) => { ears.add(l); return () => ears.delete(l); }, () => muted);

/** O nome e o andamento de cada música. As notas estão em melodias.ts e só chegam quando se toca uma. */
export const TRACKS: Record<string, { name: string; bpm: number }> = {
  pulso: { name: 'Pulso', bpm: 112 },
  manha: { name: 'Manhã', bpm: 84 },
  passos: { name: 'Passos', bpm: 98 },
  noite: { name: 'Noite', bpm: 68 },
  feira: { name: 'Feira', bpm: 126 },
  chuva: { name: 'Chuva', bpm: 74 },
  mare: { name: 'Maré', bpm: 90 },
  linha: { name: 'Linha', bpm: 120 },
  varanda: { name: 'Varanda', bpm: 78 },
  neon: { name: 'Néon', bpm: 132 },
  areia: { name: 'Areia', bpm: 104 },
  silencio: { name: 'Devagar', bpm: 60 },
  corrida: { name: 'Corrida', bpm: 140 },
  cartas: { name: 'Cartas', bpm: 96 },
};
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
export function note(a: AudioContext, out: AudioNode, wave: OscillatorType, n: number, at: number, len: number, gain: number, cut = 1800) { const o = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter(); o.type = wave; o.frequency.value = hz(n); f.frequency.value = cut; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0005, at + len); o.connect(f).connect(g).connect(out); o.start(at); o.stop(at + len + 0.05); }
/** Toca em ciclo até se chamar a função devolvida. */
export function playTrack(id: string): () => void {
  if (!TRACKS[id] || typeof AudioContext === 'undefined') return () => {};
  // O som liga-se já, com o toque da pessoa; a melodia chega logo a seguir.
  const a = audio(); let over = false, stop: (() => void) | undefined; void import('./melodias').then((m) => { if (!over) stop = m.play(a, id, TRACKS[id]!.bpm); }, () => {}); return () => { over = true; stop?.(); };
}
/** Música de fundo enquanto `on` for verdade e o som estiver ligado. */
export function useTrack(id: string | undefined, on: boolean) { const off = useMuted(); useEffect(() => (id && on && !off ? playTrack(id) : undefined), [id, on, off]); }

const chirp = (list: [number, number][], gain = 0.12) => { try { const a = audio(); let at = a.currentTime + 0.01; for (const [n, len] of list) { note(a, a.destination, 'sine', n, at, len * 1.6, gain, 4000); at += len; } } catch { /* sem som */ } };
export const sounds = { message: () => chirp([[79, 0.07], [84, 0.1]]), sent: () => chirp([[72, 0.05]], 0.05), notice: () => chirp([[76, 0.1], [81, 0.14]]), leave: () => chirp([[67, 0.1], [60, 0.16]]), join: () => chirp([[60, 0.1], [67, 0.16]]) };
/** Toque de chamada, até parar. */
export function ring() { const go = () => chirp([[76, 0.14], [79, 0.14], [84, 0.24]], 0.16); go(); const k = setInterval(go, 1900); feel('chamada'); return () => clearInterval(k); }
