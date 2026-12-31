// O que coincide com a pesquisa fica realçado em tudo o que está à vista: nomes, terras, comunidades e publicações. Pinta-se por cima, sem mexer em quem desenha cada coisa.
import { useEffect, type RefObject } from 'react';
import { fold } from '../../lib/util';

const NAME = 'procura', MOST = 400;
/** «há 9 min» não é um resultado: as horas ficam de fora. */
const CLOCK = /^\s*(há \d+|agora|ontem|hoje)\b.{0,12}$/i;
/** Onde o navegador não sabe pintar por cima, a página sublinha o que pode. */
export const paints = () => typeof Highlight !== 'undefined' && !!globalThis.CSS?.highlights;
/** As palavras que contam: sem o @ e o # e sem as de uma letra só. */
export const words = (q: string) => [...new Set(fold(q).split(/[^\p{L}\p{N}_]+/u).filter((w) => w.length > 1))];
/** Os pedaços de um texto que coincidem, por ordem. Num texto corrido só contam os princípios de palavra: «in» não acende metade da frase. */
export function hits(text: string, list: string[]): [number, number][] {
  const f = fold(text); if (f.length !== text.length) return []; const out: [number, number][] = [], long = text.length > 48;
  for (const w of list) for (let at = f.indexOf(w); at >= 0; at = f.indexOf(w, at + w.length)) if (!long || !at || !/[\p{L}\p{N}]/u.test(f[at - 1]!)) out.push([at, at + w.length]);
  return out.sort((a, b) => a[0] - b[0]).filter(([a], i, all) => !all.slice(0, i).some(([, end]) => end > a));
}
function paint(root: Element, list: string[]) {
  const ranges: Range[] = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, (n) => (CLOCK.test(n.nodeValue ?? '') || n.parentElement?.closest('button, h2, form, time, [role=status], [data-separadores]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
  for (let n = walk.nextNode(); n && ranges.length < MOST; n = walk.nextNode()) for (const [a, b] of hits(n.nodeValue ?? '', list)) { const r = document.createRange(); r.setStart(n, a); r.setEnd(n, b); ranges.push(r); }
  if (ranges.length) CSS.highlights.set(NAME, new Highlight(...ranges)); else CSS.highlights.delete(NAME);
}
/** `mark` está dentro do que se pinta. O que chegar depois, ao descer a página, também se acende. */
export function useRealce(mark: RefObject<HTMLElement | null>, q: string) {
  const list = words(q).join(' ');
  useEffect(() => {
    const root = mark.current?.parentElement; if (!root || !list || !paints()) return; let frame = 0; const run = () => { frame = 0; paint(root, list.split(' ')); }, eye = new MutationObserver(() => { frame ||= requestAnimationFrame(run); });
    run(); eye.observe(root, { childList: true, subtree: true, characterData: true }); return () => { eye.disconnect(); cancelAnimationFrame(frame); CSS.highlights.delete(NAME); };
  }, [mark, list]);
}
