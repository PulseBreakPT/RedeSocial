// O que se ouve numa chamada, medido e tocado aqui. Nada disto grava.
import { useEffect, useState, type RefObject } from 'react';

// Um só contexto de som para todas as caras: cada navegador só deixa abrir meia dúzia.
let ctx: AudioContext | undefined, users = 0;
const borrow = () => { users++; ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume().catch(() => {}); return ctx; };
const giveBack = () => { if (!--users) { void ctx?.close().catch(() => {}); ctx = undefined; } };
/** Diz se está a falar. Em `box` fica escrito `--nivel`, de 0 a 1, para o contorno respirar sem voltar a desenhar a peça. */
export function useVoice(stream: MediaStream | undefined, on: boolean, box?: RefObject<HTMLElement | null>, every?: (level: number) => void) {
  const [loud, setLoud] = useState(false), tracks = stream?.getAudioTracks?.().length ?? 0;
  useEffect(() => {
    if (!stream || !tracks || !on || typeof AudioContext === 'undefined') { setLoud(false); return; }
    const x = borrow(), a = x.createAnalyser(), src = x.createMediaStreamSource(stream), buf = new Uint8Array(a.fftSize = 512); src.connect(a); let quiet = 0, soft = 0;
    const k = setInterval(() => { a.getByteTimeDomainData(buf); let max = 0; for (const b of buf) max = Math.max(max, Math.abs(b - 128)); soft = Math.max(max / 90, soft * 0.7); box?.current?.style.setProperty('--nivel', Math.min(1, soft).toFixed(2)); every?.(Math.min(1, soft)); if (max > 12) { quiet = 0; setLoud(true); } else if (++quiet > 6) setLoud(false); }, 100);
    return () => { clearInterval(k); src.disconnect(); giveBack(); };
  }, [stream, tracks, on]); // eslint-disable-line react-hooks/exhaustive-deps
  return loud;
}
/** O sinal que se ouve do lado de cá enquanto toca do lado de lá: o dos telefones portugueses, 425 Hz, um segundo sim e cinco não. */
export function useRingback(on: boolean) {
  useEffect(() => {
    if (!on || typeof AudioContext === 'undefined') return; const x = borrow();
    const go = () => { const o = x.createOscillator(), g = x.createGain(), at = x.currentTime + 0.05; o.frequency.value = 425; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.05, at + 0.03); g.gain.setValueAtTime(0.05, at + 0.97); g.gain.linearRampToValueAtTime(0, at + 1); o.connect(g).connect(x.destination); o.start(at); o.stop(at + 1.05); };
    const first = setTimeout(go, 700), k = setInterval(go, 6000); return () => { clearTimeout(first); clearInterval(k); giveBack(); };
  }, [on]);
}
