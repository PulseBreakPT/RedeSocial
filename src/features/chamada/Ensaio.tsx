// Ver-se e ouvir-se antes de entrar. Nada disto sai do aparelho.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { t } from '../../lib/i18n';
import { camera } from '../../lib/media';
import { gear } from '../../lib/rtc';
import { INK } from '../ink';
import './ensaio.css';
import { useVoice } from './som';

/** Abre o microfone e a câmara só para experimentar, e fecha-os ao sair. Sem autorização já dada, espera que a pessoa carregue: a pergunta do navegador não pode cair do céu. */
export function useTrial({ mic, cam, now = false }: { mic: boolean; cam: boolean; /** Pergunta já: a pessoa abriu isto para experimentar. */ now?: boolean }) {
  const set = gear.use(), [go, setGo] = useState(now), [stream, setStream] = useState<MediaStream>(), [bad, setBad] = useState('');
  useEffect(() => {
    if (go || !navigator.permissions?.query) return; let live = true;
    void Promise.all([mic && 'microphone', cam && 'camera'].map(async (name) => !name || (await navigator.permissions.query({ name: name as PermissionName })).state === 'granted')).then((all) => { if (live && all.every(Boolean)) setGo(true); }, () => {});
    return () => { live = false; };
  }, [go, mic, cam]);
  useEffect(() => {
    if (!go || (!mic && !cam)) { setStream(undefined); return; } let live = true, own: MediaStream | undefined; setBad('');
    void camera({ audio: mic && { noiseSuppression: set.noise, echoCancellation: true, ...(set.mic && { deviceId: { ideal: set.mic } }) }, video: cam && { width: { ideal: 1280 }, height: { ideal: 720 }, ...(set.cam ? { deviceId: { ideal: set.cam } } : { facingMode: 'user' }) } }).then((x) => { own = x; if (live) setStream(x); else x.getTracks().forEach((k) => k.stop()); }, (e: Error) => { if (live) { setStream(undefined); setBad(e.message); } });
    return () => { live = false; own?.getTracks().forEach((k) => k.stop()); };
  }, [go, mic, cam, set.mic, set.cam, set.noise]);
  return { stream, bad, asked: go, start: () => { setBad(''); setGo(false); setTimeout(() => setGo(true)); } };
}
const BARS = 14;
/** O som que está a entrar, em barras, com a resposta a «estão a ouvir-me?». */
export function Meter({ stream, on = true }: { stream: MediaStream | undefined; on?: boolean }) {
  const box = useRef<HTMLDivElement>(null), [heard, setHeard] = useState(false), [quiet, setQuiet] = useState(false), n = useRef(0), live = on && !!stream?.getAudioTracks().length;
  useVoice(stream, live, box, (level) => { if (++n.current % 5 === 0) box.current?.setAttribute('aria-valuenow', String(Math.round(level * 100))); if (level > 0.16) setHeard(true); });
  useEffect(() => { setHeard(false); setQuiet(false); if (!live) return; const k = setTimeout(() => setQuiet(true), 6000); return () => clearTimeout(k); }, [stream, live]);
  return <div className="en-som" style={INK}><div ref={box} role="meter" aria-label={t('Volume do microfone')} aria-valuenow={0} aria-valuemin={0} aria-valuemax={100} className="en-barras">{Array.from({ length: BARS }, (_, i) => <i key={i} style={{ '--i': i / BARS } as CSSProperties} />)}</div><p role="status">{!live ? t('O microfone está desligado.') : heard ? t('Estamos a ouvir-te bem.') : quiet ? t('Não estamos a ouvir nada. Vê se está escolhido o microfone certo.') : t('Diz qualquer coisa. Se as barras mexerem, estamos a ouvir-te.')}</p></div>;
}
