// Liga os acontecimentos que chegam do servidor ao que está no ecrã.
import { useEffect } from 'react';
import { backend, rpc, type Live } from '../api/backend';
import {REVIEW_PREFIX_BUILD} from '../api/reviewScope';
import { heard, presence, queryClient, setOnline, touch, useGet, useMe } from '../api/queries';
import { ringing } from '../features/call-state';
import { t } from '../lib/i18n';
import { lives } from '../lib/lives';
import { ring } from '../lib/ring';
import { spoken, subject } from '../lib/spoken';
import { store } from '../lib/store';
import { absolute } from '../lib/util';
import { toast } from '../ui/toast';

const ears = new Set<(e: Live) => void>();
export const onLive = (fn: (e: Live) => void) => { ears.add(fn); return () => { ears.delete(fn); }; };
/** Publicações novas à espera no topo do feed. */
export const fresh = store<{ post: string; who: Extract<Live, { t: 'novo' }>['who'] }[]>([]);
/** Quem está a escrever em cada conversa. */
export interface Writing { who: string; until: number; /** Cada pessoa e até quando conta. */ all?: Record<string, number> }
export const typing = store<Record<string, Writing>>({});
/** Junta ou tira uma pessoa, e deixa cair quem já parou. Sem ninguém, a conversa sai da lista. */
export const writingNow = (l: Record<string, Writing>, chat: string, { add, drop }: { add?: string; drop?: string }, now = Date.now()) => {
  const { [chat]: was, ...rest } = l, all = Object.fromEntries(Object.entries(was?.all ?? {}).filter(([k, until]) => k !== add && k !== drop && until > now)); if (add) all[add] = now + 5000;
  const ids = Object.keys(all), who = ids.at(-1); return who ? { ...rest, [chat]: { who, until: Math.max(...Object.values(all)), all } } : rest;
};

const seeing = (path: string) => document.visibilityState === 'visible' && location.pathname.endsWith(path);
export function outside(title: string, body: string, href: string, tag: string, review=REVIEW_PREFIX_BUILD) { if (review || document.visibilityState === 'visible' || typeof Notification === 'undefined' || Notification.permission !== 'granted') return; try { const n = new Notification(title, { body, tag, icon: absolute('/icon-192.png'), badge: absolute('/badge.png') }); n.onclick = () => { focus(); location.href = absolute(href); n.close(); }; } catch { /* em Android só o service worker mostra avisos */ } }

export function useLive() {
  const { settings, id } = useMe(), sound = settings.som, { data: now } = useGet('getNow');
  useEffect(() => { lives.set(Object.fromEntries(now?.live.map((k) => [k.who, k.room]) ?? [])); return () => lives.set({}); }, [now]);
  useEffect(() => {
    let was = true;
    const on = (e: Live) => {
      if (e.t === 'mudou') { if (e.id === 'presenca') presence(); else heard(...e.topics); }
      if (e.t === 'novo') fresh.set((l) => (l.some((k) => k.post === e.post) ? l : [...l, { post: e.post, who: e.who }]));
      if (e.t === 'escreve') { typing.set((l) => writingNow(l, e.chat, { add: e.who })); setTimeout(() => typing.set((l) => writingNow(l, e.chat, {})), 5100); }
      if (e.t === 'mensagem') { typing.set((l) => writingNow(l, e.chat, { drop: e.from })); touch('chats'); if (e.quiet || e.from === id) { ears.forEach((f) => f(e)); return; } if (sound) ring('message'); if (!seeing(`/mensagens/${e.chat}`)) { toast(`${e.name}: ${spoken(e.text)}`, { to: `/mensagens/${e.chat}`, raw: true, who: e.face }); outside(e.name, spoken(e.text), `/mensagens/${e.chat}`, e.chat); } }
      if (e.t === 'aviso') { heard('notices', ...(/^\/(perfil|amigos|aniversarios|definicoes)\b/.test(e.href) ? ['people' as const] : [])); if (sound) ring('notice'); const says = `${e.who} ${t(e.what)}${e.name ? ` (${subject(e.name)})` : ''}`.trim(); toast(says, { to: e.href, raw: true, who: e.face }); outside('Lusorae', says, e.href, e.notice); }
      if (e.t === 'toca') ringing.set(e.room); if (e.t === 'parou' && ringing.get() === e.room) ringing.set(null);
      if (e.t === 'saiu') location.reload();
      ears.forEach((f) => f(e));
    };
    // Depois de uma falha de rede não se sabe o que se perdeu: refresca-se tudo o que está à vista.
    const stop = backend().listen(on, (yes) => { setOnline(yes); if (yes && !was) void queryClient.invalidateQueries({ refetchType: 'active' }); was = yes; });
    return stop;
  }, [id, sound]);
}

/** Tempo de uso, contado só com a página à vista. */
export const spent = store({ since: Date.now(), used: 0 });
export function useUsage() { useEffect(() => { let last = Date.now(); const k = setInterval(() => { const now = Date.now(), secs = Math.min(120, Math.round((now - last) / 1000)); last = now; if (document.visibilityState !== 'visible' || !navigator.onLine) { if (secs >= 60) spent.set((s) => ({ ...s, since: now })); return; } void rpc('usage', { secs }).then((r) => spent.set((s) => ({ ...s, used: r.used })), () => {}); }, 60_000); return () => clearInterval(k); }, []); }
