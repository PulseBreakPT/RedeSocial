import {localState} from './workspaceStorage';
// Rascunhos locais de histórias: expiração real e eliminação por conta, sem rede.
const DAY = 864e5, TTL = 7 * DAY;
const prefix = 'largo:historia:', autoPrefix = 'largo:historia-auto:';
type BrowserStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;
const browser = () => (import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage);
type Source = () => BrowserStore;
const key = (me: string, auto = false) => (auto ? autoPrefix : prefix) + me;
const remove = (s: BrowserStore, k: string) => { try { s.removeItem(k); } catch { /* armazenamento indisponível */ } };
function read<T>(s: BrowserStore, k: string, now: number): { at: number; work: T } | undefined {
  try {
    const raw = s.getItem(k);
    if (raw === null) return;
    const d = JSON.parse(raw) as { at?: unknown; work?: unknown } | null;
    if (d && typeof d.at === 'number' && Number.isFinite(d.at) && d.at <= now && now - d.at < TTL && d.work && typeof d.work === 'object' && !Array.isArray(d.work)) return { at: d.at, work: d.work as T };
  } catch { /* conteúdo ilegível não é recuperado */ }
  remove(s, k);
}
export function readStoryDraft<T>(me: string, now = Date.now(), source: Source = browser): T | undefined {
  try {
    const s = source(), a = read<T>(s, key(me), now), b = read<T>(s, key(me, true), now);
    return a && (!b || a.at >= b.at) ? a.work : b?.work;
  } catch { return; }
}
export function saveStoryDraft<T>(me: string, work: T, auto = false, now = Date.now(), source: Source = browser) {
  source().setItem(key(me, auto), JSON.stringify({ at: now, work }));
}
export function dropStoryDraft(me: string, auto = false, source: Source = browser) {
  try { remove(source(), key(me, auto)); } catch { /* armazenamento indisponível */ }
}
export function clearStoryDrafts(me: string, source: Source = browser) {
  dropStoryDraft(me, false, source);
  dropStoryDraft(me, true, source);
}
/** Só elimina chaves conhecidas expiradas ou inválidas; preserva as de outras contas ainda válidas. */
export function pruneStoryDrafts(now = Date.now(), source: Source = browser) {
  try {
    const s = source(), keys: string[] = [];
    for (let i = 0; i < s.length; i++) {
      const k = s.key(i);
      if (k?.startsWith(prefix) || k?.startsWith(autoPrefix)) keys.push(k);
    }
    for (const k of keys) read(s, k, now);
  } catch { /* armazenamento indisponível */ }
}

/** Cada edição tem uma geração. Uma operação que terminou tarde não pode escrevê-la de novo. */
export function storyDraftGeneration() {
  let generation = 0, open = false;
  return {
    open: () => { generation++; open = true; },
    invalidate: () => { generation++; },
    close: () => { generation++; open = false; },
    ticket: () => { const at = generation, wasOpen = open; return () => wasOpen && open && at === generation; },
  };
}
