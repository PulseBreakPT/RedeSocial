// O número de coisas por ver no separador do navegador. As páginas continuam a escrever o título delas: isto só lhes junta o número à frente.
const MARK = /^\(\d+\+?\) /;
/** O título da página, sem o número. */
export const bareTitle = () => document.title.replace(MARK, '');
/** Mostra «(2) …» enquanto houver por ver, mesmo que a página mude de título entretanto. Devolve como se desfaz. */
export function counting(n: number) {
  const write = () => { const want = `${n > 0 ? `(${n > 99 ? '99+' : n}) ` : ''}${bareTitle()}`; if (document.title !== want) document.title = want; };
  write(); const el = document.querySelector('title'); if (!n || !el) return;
  const watch = new MutationObserver(write); watch.observe(el, { childList: true, characterData: true, subtree: true });
  return () => { watch.disconnect(); document.title = bareTitle(); };
}
