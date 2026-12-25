// Contas pequenas que tornam as páginas mais espertas. Sem estado, para se poderem testar.
import { fold, HOUR } from '../../core/text';

/** Quantas letras é preciso mudar para ir de uma palavra à outra. */
export function apart(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + Number(a[i - 1] !== b[j - 1])); row = next; }
  return row[b.length]!;
}
/** O endereço conhecido mais parecido com o que se escreveu, se for mesmo parecido. */
export function closest(path: string, known: readonly string[]) {
  let word = path.split('/').find(Boolean) ?? ''; try { word = decodeURIComponent(word); } catch { /* fica como veio */ } word = fold(word).replace(/[^a-z0-9]/g, '');
  const best = known.map((k) => ({ k, d: apart(word, k.replace(/[^a-z0-9]/g, '')) })).sort((a, b) => a.d - b.d)[0];
  return word.length > 2 && best && best.d <= Math.max(1, Math.floor(word.length / 4)) ? best.k : undefined;
}
/** Quanto se envia a cada pessoa, a partir de 4 Mb/s de envio, que é o que uma ligação de casa aguenta sem falhas. */
export function perViewer(n: number) { const video = Math.round(Math.min(1_500_000, Math.max(120_000, 4_000_000 / Math.max(1, n)))); return { video, audio: n > 12 ? 24_000 : 48_000, scale: video < 350_000 ? 4 : video < 900_000 ? 2 : 1 }; }
interface When { id: string; at: number; until?: number | undefined; days?: unknown; cancelled: boolean; mine: string }
const stop = (e: When) => e.until ?? e.at + 2 * HOUR;
/** Outros encontros a que se vai e que calham à mesma hora. Sem hora de fim, contam-se duas horas. */
export const clashes = <T extends When>(e: When, others: readonly T[]) => (e.cancelled || e.days ? [] : others.filter((o) => o.id !== e.id && o.mine === 'vou' && !o.cancelled && !o.days && o.at < stop(e) && e.at < stop(o)));
export const running = (e: When, now = Date.now()) => !e.cancelled && !e.days && e.at <= now && now < stop(e);
/** Anos feitos à data. */
export function ageOn(birth: string, now = new Date()) { const [y, m, d] = birth.split('-').map(Number); if (!y || !m || !d) return undefined; return now.getFullYear() - y - Number(now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)); }
