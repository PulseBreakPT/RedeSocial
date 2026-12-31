// O que a página inteira precisa de saber, posto onde faz falta e não numa regra que obrigue a refazer tudo.
import { notifyManager } from '@tanstack/react-query';
import { lift } from './lift';

const root = document.documentElement;
/** Com uma janela aberta, a página por baixo não anda. */
export function lock() {
  const on = !!document.querySelector('dialog[open]'); if (on === (root.dataset.presa !== undefined)) return;
  if (on) root.dataset.presa = innerWidth > root.clientWidth ? 'larga' : ''; else delete root.dataset.presa;
}
export const watchLock = () => { lock(); new MutationObserver(lock).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] }); };

let turning = 0, held: (() => void)[] | undefined;
/** Quanto uma resposta pode esperar pela página que está a andar. Aí o movimento já assentou, falta-lhe menos de um ponto. */
const PATIENCE = 300;
const release = () => { const all = held; held = undefined; all?.forEach((f) => setTimeout(f)); };
/** Enquanto a página anda, o que chega do servidor espera. Se o esqueleto desse lugar ao conteúdo a meio, o navegador perdia as peças que voam e cortava a mudança; e desenhar a página nova custa imagens ao movimento. */
export function hold(v: Pick<ViewTransition, 'finished'>, wait = PATIENCE) { const mine = held ??= [], end = () => { if (held === mine) release(); }; setTimeout(end, wait); void v.finished.then(end, end); }
/** A barra de baixo fica quieta enquanto a página muda: para isso precisa de um nome, mas só durante a mudança. */
export function watchTurns() {
  if (!document.startViewTransition) return; notifyManager.setScheduler((f) => { setTimeout(() => { if (held) held.push(f); else f(); }); }); const start = document.startViewTransition.bind(document), put = () => document.querySelector<HTMLElement>('[data-abas]')?.style.setProperty('view-transition-name', turning ? 'abas' : '');
  document.startViewTransition = ((run) => { turning++; put(); const v = start(run), end = () => { turning--; put(); }; void v.updateCallbackDone.then(() => { put(); hold(v); }, () => {}); void v.ready.then(lift, () => {}); void v.finished.then(end, end); return v; }) as typeof document.startViewTransition;
}
