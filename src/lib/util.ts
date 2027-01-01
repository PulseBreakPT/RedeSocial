import { locale, t } from './i18n';
export { fold, clip, DAY, HOUR, MIN } from '../../core/text';

export const plural = (k: number, one: string, many: string) => `${k.toLocaleString(locale)} ${t(k === 1 ? one : many)}`;
export const count = (k: number) => new Intl.NumberFormat(locale, { notation: k > 9999 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(k);

export function ago(ts: number | undefined, now = Date.now()): string {
  if (!ts) return t('há algum tempo');
  const m = Math.max(0, Math.round((now - ts) / 60000));
  if (m < 1) return t('agora');
  if (m < 60) return t('há {n} min', { n: m });
  const h = Math.round(m / 60);
  if (h < 24) return t('há {n} h', { n: h });
  const d = Math.round(h / 24);
  if (d < 7) return d === 1 ? t('há 1 dia') : t('há {n} dias', { n: d });
  const when = new Date(ts);
  return when.toLocaleDateString(locale, { day: 'numeric', month: 'long', ...(when.getFullYear() !== new Date(now).getFullYear() && { year: 'numeric' }) });
}
export const clock = (ts: number) => new Date(ts).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
export const shortDay = (ts: number) => new Date(ts).toLocaleDateString(locale, { day: 'numeric', month: 'short' });
export const fullDate = (ts: number) => new Date(ts).toLocaleString(locale, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

const dayKey = (ts: number) => new Date(ts).toDateString();
export const sameDay = (a: number, b: number) => dayKey(a) === dayKey(b);
export function dayLabel(ts: number, now = Date.now()): string {
  if (sameDay(ts, now)) return t('Hoje');
  if (sameDay(ts, now - 864e5)) return t('Ontem');
  if (sameDay(ts, now + 864e5)) return t('Amanhã');
  return new Date(ts).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
}
/** 75 → 1:15 */
export const span = (secs: number) => { const s = Math.max(0, Math.round(secs)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`; };
export const minutes = (n: number) => (n < 60 ? t('{n} min', { n }) : n % 60 ? t('{h} h {n} min', { h: Math.floor(n / 60), n: n % 60 }) : t('{n} h', { n: n / 60 }));
export const bytes = (n: number) => (n < 1024 ** 2 ? `${Math.max(1, Math.round(n / 1024))} kB` : `${(n / 1024 ** 2).toLocaleString(locale, { maximumFractionDigits: 1 })} MB`);
/** Valor para <input type="datetime-local">, na hora local. */
export const toLocal = (ts: number) => new Date(ts - new Date(ts).getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.calmo === '1';
export const initials = (name: string) => { const w = name.trim().split(/\s+/); return ((w[0]?.[0] ?? '') + (w.length > 1 ? w.at(-1)![0] : '')).toUpperCase(); };
/** Dias de calendário que faltam para uma data. */
export const daysTo = (at: number) => Math.max(0, Math.round((new Date(at).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5));
export const firstName = (name: string) => name.split(' ')[0]!;
export const absolute = (path: string) => new URL(import.meta.env.BASE_URL.replace(/\/$/, '') + path, location.origin).href;
export async function copy(text: string) { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } }
export function download(name: string, blob: Blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

/** Só mexe no que é mesmo um número: 912345678 passa a 912 345 678. Emails e nomes ficam como estão. */
export function tidyPhone(v: string) {
  const raw = v.trim(), n = raw.replace(/[\s().-]/g, '').replace(/^00/, '+'); if (!/^\+?\d{9,15}$/.test(n)) return raw; const pt = /^(?:\+351)?([29]\d{8})$/.exec(n)?.[1];
  return pt ? `${n[0] === '+' ? '+351 ' : ''}${pt.replace(/(\d{3})(?=\d)/g, '$1 ')}` : n;
}
/** Um código de seis números lê-se melhor em dois grupos. Os de recuperação, com letras, ficam como estão. */
export const inThrees = (v: string) => { const n = v.replace(/\s/g, ''); return /^\d{4,6}$/.test(n) ? `${n.slice(0, 3)} ${n.slice(3)}` : /^\d*$/.test(n) ? n : v; };
