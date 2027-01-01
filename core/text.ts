/** Compara sem acentos nem maiúsculas: "cafe" encontra "Café". */
export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
// Letras de outros alfabetos que se confundem com as nossas.
const TWIN: Record<string, string> = Object.fromEntries([...'аaеeоoрpсcуyхxкkмmтtнhвbіiјjѕsԁdɡgοoαaρpεeιiκkνvτtυuηnɑaıi'].reduce<[string, string][]>((l, k, i, all) => (i % 2 ? l : [...l, [k, all[i + 1]!]]), []));
/** Cada sinal como se lê: «𝗽𝗼𝗿𝗻𝗼» e «ｐｏｒｎｏ» são letras normais, e um «о» russo no meio de uma palavra nossa é um «o». Uma palavra toda noutro alfabeto fica como está. */
export function claro(text: string): string[] {
  const all = [...text], out = all.map((c) => fold(/[\p{L}\p{N}]/u.test(c) && c !== 'º' && c !== 'ª' ? c.normalize('NFKC') : c)), letter = /\p{L}/u;
  for (let i = 0; i < out.length;) { if (!letter.test(out[i]!)) { i++; continue; } let j = i, ours = false; while (j < out.length && (out[j] === '' || /[\p{L}\p{N}@$.\-_*]/u.test(out[j]!))) { ours ||= /[a-z]/.test(out[j]!); j++; } if (ours) for (let k = i; k < j; k++) out[k] = TWIN[out[k]!] ?? out[k]!; i = j; }
  return out;
}
export const HANDLE = /^[a-z0-9_.]{3,20}$/;
export const hashtags = (t: string) => [...new Set([...t.matchAll(/#([\p{L}\p{N}_]{2,40})/gu)].map((m) => fold(m[1]!)))];
export const mentions = (t: string) => [...new Set([...t.matchAll(/@([a-z0-9_.]{3,20})/gi)].map((m) => m[1]!.toLowerCase().replace(/\.+$/, '')))];
const whole = (u: string) => { try { return !!new URL(u); } catch { return false; } };
export const links = (t: string) => [...t.matchAll(/https?:\/\/[^\s<>"]+/g)].map((m) => m[0].replace(/[.,;:!?)]+$/, '')).filter(whole);
export const newId = (p: string) => p + crypto.randomUUID().replaceAll('-', '').slice(0, 20);
/** Um segredo impossível de adivinhar, próprio para andar numa ligação. */
export const token = (n = 32) => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
export const day = (at: number) => new Date(at).toISOString().slice(0, 10);
export const clip = (t: string, n = 90) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);
export const DAY = 864e5, HOUR = 36e5, MIN = 6e4;
