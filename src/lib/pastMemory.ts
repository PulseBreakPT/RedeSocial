// Onde vivem as pesquisas da sessão: só em memória. Fica à parte de `past.ts` porque o arranque
// precisa de limpar estas listas, mas não do filtro de palavras (`core/palavras`), que é pesado.
// Para escrever pesquisas usar sempre `past.ts`, que recusa pedidos de ajuda.
export const pastMemory = { recent: [] as string[], saved: [] as string[] };
export function clearPast() { pastMemory.recent = []; pastMemory.saved = []; }
