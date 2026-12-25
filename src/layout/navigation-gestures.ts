// Gestos discretos: nunca transformam um scroll, uma seleção ou um toque num clique de navegação.
export type Point = { x: number; y: number };
export const swipeDirection = (start: Point, end: Point, elapsed: number, threshold = 66): -1 | 0 | 1 => {
  const dx = end.x - start.x, dy = Math.abs(end.y - start.y);
  return elapsed <= 750 && Math.abs(dx) >= threshold && Math.abs(dx) > dy * 1.65 ? dx > 0 ? 1 : -1 : 0;
};
export const NAV_PATHS = ['/', '/videos', '/mensagens'] as const;
export const primaryIndex = (path: string) => NAV_PATHS.findIndex(p => p === '/' ? path === '/' : path === p || path.startsWith(p + '/'));
export function adjacentPrimary(path: string, direction: -1 | 1) {
  const at = primaryIndex(path);
  return at < 0 ? undefined : NAV_PATHS[at - direction];
}
export function searchText(raw: string) { return raw.trim().replace(/\s+/gu, ' ').slice(0, 80); }
export function backSurface(target: Element, boundary: HTMLElement) {
  if (!boundary.contains(target) || target.closest('a, button, input, textarea, select, [contenteditable], [role=button], [role=slider], [role=tab], [role=menu], [role=log], [draggable=true], video, audio, img, canvas, dialog, [popover], [data-sem-gesto]')) return false;
  for (let node: Element | null = target; node && node !== boundary; node = node.parentElement) {
    if (node instanceof HTMLElement && (node.scrollWidth > node.clientWidth + 3 && /auto|scroll/.test(getComputedStyle(node).overflowX))) return false;
  }
  return true;
}
