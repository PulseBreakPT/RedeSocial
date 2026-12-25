/** Tocar fora só fecha: o clique que vem desse toque não carrega também no que está por baixo. */
export function swallow(e: { pointerType: string }) {
  if (e.pointerType === 'mouse') return;
  const eat = (k: Event) => { k.preventDefault(); k.stopPropagation(); }, off = () => removeEventListener('click', eat, true);
  addEventListener('click', eat, { capture: true, once: true });
  addEventListener('pointerup', () => setTimeout(off, 60), { once: true });
  addEventListener('pointercancel', off, { once: true });
}
