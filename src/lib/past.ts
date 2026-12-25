// As últimas pesquisas, só neste aparelho.
const KEY = 'largo:pesquisas';
export const past = {
  read: (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]; } catch { return []; } },
  write: (l: string[]) => { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* sem histórico */ } },
  add: (q: string) => { if (q.trim().length > 2) past.write([q, ...past.read().filter((x) => x !== q)].slice(0, 8)); },
};
