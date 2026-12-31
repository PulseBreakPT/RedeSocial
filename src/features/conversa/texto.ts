// Contas pequenas sobre texto e reações, sem nada de ecrã, para se poderem experimentar à parte.
import { fold } from '../../../core/text';
import type { Message, Reaction } from '../../../core/types';

/** Onde aparece o que se procura, sem ligar a acentos nem a maiúsculas. Devolve posições no texto original, para se poder pintar por cima dele. */
export function trechos(texto: string, procura: string): [number, number][] {
  const alvo = fold(procura.trim()); if (!alvo) return [];
  // Tirar os acentos muda o comprimento («ç» pode vir em dois sinais): guarda-se de onde veio cada letra.
  let liso = ''; const de: number[] = []; let i = 0;
  for (const letra of texto) { for (const k of fold(letra)) { liso += k; for (let n = 0; n < k.length; n++) de.push(i); } i += letra.length; }
  const out: [number, number][] = [];
  for (let at = liso.indexOf(alvo); at >= 0; at = liso.indexOf(alvo, at + alvo.length)) { const fim = at + alvo.length; let ate = fim < de.length ? de[fim]! : texto.length; /* O acento que vinha a seguir à última letra é dela. */ if (ate === de[fim - 1]) ate++; out.push([de[at]!, ate]); }
  return out;
}

type Reacoes = Message['reactions'];
/** As reações como ficam depois deste toque, antes de o servidor responder. Cada pessoa tem só uma: a nova tira a antiga. */
export function comVontade(l: Reacoes, quero: Reaction | undefined): Reacoes {
  const sem = l.map((r) => (r.mine ? { ...r, mine: false, n: r.n - 1 } : r)).filter((r) => r.n > 0 || r.kind === quero);
  if (!quero) return sem;
  return sem.some((r) => r.kind === quero) ? sem.map((r) => (r.kind === quero ? { ...r, mine: true, n: r.n + 1 } : r)) : [...sem, { kind: quero, n: 1, mine: true }];
}
