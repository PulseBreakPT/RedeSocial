import { useState } from 'react';
import './rola.css';

/** Um número que muda à vista: só os algarismos que mudaram entram a rodar, por baixo se sobe e por cima se desce. */
export function Rola({ n, text }: { n: number; /** Como se escreve, se não for tal e qual. */ text: string }) {
  const [v, setV] = useState({ n, text, was: text, up: true });
  if (v.text !== text) setV({ n, text, was: v.text, up: n >= v.n });
  // Alinha pela direita: de 99 para 100, as unidades comparam-se com as unidades.
  const off = v.was.length - text.length;
  return <span className="rola" data-desce={!v.up || undefined}>{[...text].map((c, i) => <span key={`${text.length - i}${c}`} data-novo={v.was !== text && v.was[i + off] !== c || undefined}>{c}</span>)}</span>;
}
