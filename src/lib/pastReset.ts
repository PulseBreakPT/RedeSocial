// O arranque tem de saber apagar as pesquisas ao sair da conta, mas não precisa da lista de palavras que as filtra.
// Sem o past.ts carregado não há pesquisas para apagar.
let clear = () => {};
export const registerPastReset = (run: () => void) => { clear = run; };
export const clearPast = () => clear();
