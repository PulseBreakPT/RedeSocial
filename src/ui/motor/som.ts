// Sons curtos dos gestos, feitos na hora: nenhum ficheiro se descarrega. Vêm desligados.
import { getPrefs } from '../../lib/prefs';

/** Notas em Hz, quanto dura cada uma em segundos e o volume. */
export const NOTES: Record<string, [number[], number, number]> = { toque: [[620], 0.05, 0.05], limite: [[440], 0.06, 0.05], agarra: [[300], 0.08, 0.06], certo: [[660, 990], 0.09, 0.05], erro: [[330, 220], 0.12, 0.05] };
let out: AudioContext | undefined;
export function sound(kind: string) {
  const n = NOTES[kind]; if (!n || !getPrefs().sound || document.hidden || typeof AudioContext === 'undefined') return;
  try {
    out ??= new AudioContext(); if (out.state === 'suspended') void out.resume(); const [notes, len, loud] = n;
    notes.forEach((hz, i) => { const at = out!.currentTime + i * len * 0.8, tone = out!.createOscillator(), gain = out!.createGain(); tone.type = 'sine'; tone.frequency.setValueAtTime(hz, at); tone.frequency.exponentialRampToValueAtTime(hz * 0.8, at + len); gain.gain.setValueAtTime(loud, at); gain.gain.exponentialRampToValueAtTime(0.0001, at + len); tone.connect(gain).connect(out!.destination); tone.start(at); tone.stop(at + len); });
  } catch { /* Sem som neste aparelho: o gesto conta na mesma. */ }
}
