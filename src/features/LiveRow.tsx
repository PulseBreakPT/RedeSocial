// Quem está agora nos comentários: «A Beatriz está a responder» e quantas pessoas mais estão a ler.
import { useEffect, useRef, useState } from 'react';
import type { Out } from '../../core/index';
import type { Post } from '../../core/types';
import { rpc } from '../api/backend';
import { onLive } from '../layout/live';
import { t } from '../lib/i18n';
import { firstName } from '../lib/util';
import { Faces } from '../ui/Faces';
import { INK } from './ink';
import './vivo.css';

type Now = Out<'commentPulse'>;
const EVERY = 25_000, TELL = 3_000;
export function LiveRow({ post, text }: { post: Post; text: string }) {
  const [now, setNow] = useState<Now>({ here: 0, writing: [] }), told = useRef(0), was = useRef(text);
  const beat = useRef<(writing?: boolean) => void>(() => {}); beat.current = (writing) => { if (document.visibilityState !== 'visible' || !navigator.onLine) return; void rpc('commentPulse', { post: post.id, ...(writing !== undefined && { writing }) }).then((r) => { if (r) setNow(r); }, () => {}); };
  useEffect(() => {
    let again: ReturnType<typeof setTimeout> | undefined; beat.current(); const k = setInterval(() => beat.current(), EVERY), look = () => { if (document.visibilityState === 'visible') beat.current(); };
    // Quem escreve diz-se logo; ao fim de uns segundos sem mais nada, volta-se a perguntar e o nome sai.
    const stop = onLive((e) => { if (e.t !== 'escreve' || e.chat !== `post:${post.id}`) return; clearTimeout(again); again = setTimeout(() => beat.current(), 6_500); setNow((n) => { if (!n.writing.some((p) => p.id === e.who)) beat.current(); return n; }); });
    document.addEventListener('visibilitychange', look);
    return () => { clearInterval(k); clearTimeout(again); stop(); document.removeEventListener('visibilitychange', look); void rpc('commentPulse', { post: post.id, bye: true }).catch(() => {}); };
  }, [post.id]);
  useEffect(() => { if (text === was.current) return; const had = was.current; was.current = text; if (text.trim() ? Date.now() - told.current > TELL : !!had.trim()) { told.current = text.trim() ? Date.now() : 0; beat.current(!!text.trim()); } }, [text]);
  const { writing, here } = now, [a, b] = writing, rest = here - writing.length;
  return <div className="v-agora" style={INK} role="status">{a ? <><Faces who={writing} size={24} /><span>{writing.length > 2 ? t('{name} e mais {n} estão a responder', { name: firstName(a.name), n: writing.length - 1 }) : b ? t('{a} e {b} estão a responder', { a: firstName(a.name), b: firstName(b.name) }) : t('{name} está a responder', { name: firstName(a.name) })}</span><span className="v-pontos" aria-hidden><i /><i /><i /></span></> : rest > 1 && <span>{t('{n} pessoas estão aqui agora', { n: rest })}</span>}</div>;
}
