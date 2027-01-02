// Vidro líquido: nas bordas da barra de baixo, o que passa por trás dobra-se como através de uma lente. Só nos navegadores que sabem passar um filtro de SVG para trás da peça; nos outros fica o desfoque.
import { rich } from './spring';

const BEZEL = 18, NS = 'http://www.w3.org/2000/svg';
/** Para onde a lente puxa a imagem neste ponto, de -1 a 1 em cada direção: nada a meio, cada vez mais junto à borda. */
export function bend(x: number, y: number, w: number, h: number, r: number, bezel = BEZEL): [number, number] {
  const px = x - w / 2, py = y - h / 2, qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r), ax = Math.max(qx, 0), ay = Math.max(qy, 0), far = Math.hypot(ax, ay);
  const inside = r - far - Math.min(Math.max(qx, qy), 0); if (inside >= bezel || inside < 0) return [0, 0];
  const m = (1 - inside / bezel) ** 2, [nx, ny] = far > 0 ? [(Math.sign(px) * ax) / far, (Math.sign(py) * ay) / far] : qx > qy ? [Math.sign(px), 0] : [0, Math.sign(py)];
  return [-nx * m || 0, -ny * m || 0];
}
/** Só no Chromium é que o filtro chega ao que está por trás. */
const able = () => 'userAgentData' in navigator && CSS.supports('backdrop-filter', 'url(#a)');
function chart(w: number, h: number, r: number, top: number) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h + top; const g = cv.getContext('2d'); if (!g) return; const img = g.createImageData(w, h + top);
  for (let y = -top, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const [dx, dy] = y < 0 ? [0, 0] : bend(x + .5, y + .5, w, h, r); img.data[i] = 128 + dx * 127; img.data[i + 1] = 128 + dy * 127; img.data[i + 2] = 128; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0); return cv.toDataURL();
}
const step = (name: string, with_: Record<string, string | number>) => { const el = document.createElementNS(NS, name); for (const [k, v] of Object.entries(with_)) el.setAttribute(k, String(v)); return el; };
let svg: SVGSVGElement | undefined, count = 0;
/** Põe a lente na peça e volta a talhá-la quando ela muda de tamanho. */
export function lens(el: HTMLElement) {
  if (!able() || el.dataset.lente) return; const id = `lente-${++count}`; el.dataset.lente = id; let was = ''; /* O vidro da barra de baixo tem lugar por cima para a água subir. */ const top = el.matches('[data-abas]') ? 14 : 0;
  if (!svg) { svg = document.createElementNS(NS, 'svg'); svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.setAttribute('aria-hidden', 'true'); svg.style.position = 'absolute'; document.body.append(svg); }
  const filter = document.createElementNS(NS, 'filter'); filter.id = id; svg.append(filter);
  const cut = () => {
    if (!el.isConnected) { size.disconnect(); filter.remove(); return; } const w = el.offsetWidth, h = el.offsetHeight; if (!w || !h || `${w} ${h}` === was) return; if (!rich()) { el.style.removeProperty('--lente'); return; } const map = chart(w, h, Math.min(w, h) / 2, top); if (!map) return; was = `${w} ${h}`;
    for (const [k, v] of Object.entries({ x: 0, y: 0, width: w, height: h + top, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' })) filter.setAttribute(k, String(v));
    filter.replaceChildren(
      step('feImage', { href: map, x: 0, y: 0, width: w, height: h + top, preserveAspectRatio: 'none', result: 'm' }), step('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 6, result: 'b' }),
      step('feDisplacementMap', { in: 'b', in2: 'm', scale: 56, xChannelSelector: 'R', yChannelSelector: 'G', result: 'd' }), step('feColorMatrix', { in: 'd', type: 'saturate', values: 1.7 }),
    );
    el.style.setProperty('--lente', `url(#${id})`);
  };
  const size = new ResizeObserver(cut); size.observe(el);
}
/** As peças de vidro entram e saem da página: procura-se a cada mudança, e cada uma só se talha uma vez. */
export const glaze = (root: ParentNode = document) => root.querySelectorAll<HTMLElement>('[data-abas], .d-pilula').forEach(lens);
