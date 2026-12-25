import { openComposer } from '../layout/composer-state';

/** Os atalhos do teclado, em todo o site. Quem escreve num campo não os dispara. */
export function listen({ go, find, palette }: { go: (to: string) => void; find: () => void; palette: () => void }) {
  const onKey = (e: KeyboardEvent) => {
    const typing = (e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable]'), k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'k') { e.preventDefault(); if (!location.pathname.includes('/administracao')) palette(); }
    if (typing || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (k === 'n') { e.preventDefault(); openComposer(); } if (k === '/') { e.preventDefault(); find(); } if (k === 'm') go('/mensagens'); if (k === 'h') go('/'); if (k === 'a') go('/notificacoes'); if (k === '?') void import('../features/care-extras').then((m) => m.openShortcuts());
    if ((!e.repeat && 'jklcs'.includes(k)) || k === 'enter') press(k);
  };
  addEventListener('keydown', onKey); return () => removeEventListener('keydown', onKey);
}
// Andar pelas publicações só com o teclado: J e K mudam, L gosta, C comenta, S guarda, Enter abre.
const calm = () => document.documentElement.dataset.calmo === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const cards = () => [...document.querySelectorAll<HTMLElement>('main article > :first-child')].filter((k) => k.offsetParent !== null);
function press(k: string) {
  const list = cards(); if (!list.length) return; const top = 90, at = list.findIndex((c) => c.contains(document.activeElement)), near = list.findIndex((c) => c.getBoundingClientRect().bottom > top + 40);
  if (k === 'j' || k === 'k') { const next = list[at < 0 ? Math.max(0, near) : Math.min(list.length - 1, Math.max(0, at + (k === 'j' ? 1 : -1)))]!; next.tabIndex = -1; next.focus({ preventScroll: true });
    // Mostra em que publicação se está, até se sair dela.
    next.style.outline = '2px solid currentColor'; next.style.outlineOffset = '-2px'; next.style.borderRadius = '14px'; next.addEventListener('blur', () => next.removeAttribute('style'), { once: true }); scrollTo({ top: scrollY + next.getBoundingClientRect().top - top, behavior: calm() ? 'auto' : 'smooth' }); return; }
  const card = list[at < 0 ? near : at]; if (!card) return;
  if (k === 'enter') { if (document.activeElement === card) card.querySelector<HTMLElement>('a[href*="/p/"]')?.click(); return; }
  card.querySelector<HTMLElement>(k === 'l' ? '[data-gostar]' : k === 'c' ? '[data-comentar]' : '[data-guardar]')?.click();
}
