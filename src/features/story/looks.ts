import { STORY_ART, STORY_COLORS } from '../../../core/storyBackgrounds';
import { scenery } from '../scenery';
// O que é igual ao criar e ao ver: letras, cores, medidas e o traço do desenho.
import type { CSSProperties } from 'react';
import type { Frame, MediaUse, Sticker, StickerKind, Stroke } from '../../../core/types';

/** Letras do texto: nome à vista, família, peso, ficheiro e jeito. Só se descarregam quando aparecem numa história. */
export const FONTS: { name: string; family: string; weight: number; file?: string; look?: CSSProperties; glow?: boolean }[] = [
  { name: 'Moderna', family: 'Manrope', weight: 800, look: { letterSpacing: '-.035em' } },
  { name: 'Simples', family: 'DM Sans', weight: 600 },
  { name: 'Elegante', family: 'Playfair Display', weight: 700, file: 'Playfair-700', look: { letterSpacing: '-.015em' } },
  { name: 'Assinatura', family: 'Caveat', weight: 700, file: 'Caveat-700', look: { fontSize: '1.2em', lineHeight: 1 } },
  { name: 'Néon', family: 'Pacifico', weight: 400, file: 'Pacifico', glow: true, look: { lineHeight: 1.5 } },
  { name: 'Máquina', family: 'Courier Prime', weight: 700, file: 'CourierPrime-700', look: { letterSpacing: '-.03em' } },
  { name: 'Cartaz', family: 'Anton', weight: 400, file: 'Anton', look: { textTransform: 'uppercase', letterSpacing: '.005em', lineHeight: 1.25 } },
  { name: 'Banda', family: 'Bangers', weight: 400, file: 'Bangers', look: { letterSpacing: '.03em' } },
  { name: 'Placa', family: 'Barlow Condensed', weight: 600, look: { textTransform: 'uppercase', letterSpacing: '.01em' } },
];
const got = new Set<string>();
export function loadFont(i = 0) {
  const f = FONTS[i]; if (!f?.file || got.has(f.file) || typeof FontFace === 'undefined') return; got.add(f.file);
  const face = new FontFace(f.family, `url(${import.meta.env.BASE_URL}fonts/${f.file}.woff2)`, { weight: String(f.weight), display: 'swap' }); document.fonts.add(face); void face.load().catch(() => got.delete(f.file!));
}
/** Matiz de cada fundo, pela ordem de `PAPERS`. */
const HUES = [255, 320, 25, 72, 150, 205];
const LIGHT = 'radial-gradient(125% 78% at 94% 0%, oklch(.54 .102 var(--m)), #0000 74%), radial-gradient(130% 70% at 0% 100%, oklch(.18 .045 calc(var(--m) - 26)), #0000 76%), linear-gradient(200deg, oklch(.42 .083 var(--m)), oklch(.26 .062 var(--m)))';
/** A mesma arte no estúdio, na publicação e na miniatura. */
export function ground(tone: number, preview = false): CSSProperties {
  const key = STORY_ART[tone - STORY_COLORS];
  if (!key) return { '--m': HUES[tone] ?? HUES[0], backgroundImage: LIGHT } as CSSProperties;
  const shade = preview ? '' : 'linear-gradient(#0413325c, #03133582 50%, #0313356b), ';
  return { '--mar': 0, backgroundImage: shade + scenery(key, preview), backgroundPosition: preview ? 'center 78%' : 'center', backgroundSize: 'cover', backgroundColor: '#101d49' } as CSSProperties;
}
/** Matiz da capa de cada música. */
export const TUNE: Record<string, number> = { pulso: 262, manha: 72, passos: 25, noite: 300, feira: 45, chuva: 215 };
export const COLORS = ['#ffffff', '#1f1b1c', '#2450d3', '#d3defd', '#0f6b5c', '#7a8f3a', '#f2c14e', '#d9772b', '#c23a3a', '#8c2f39', '#e8a0b4', '#7b4fa3', '#e9dcc3', '#8a6b4a', '#a8c5d6', '#6b6467'];
const part = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255, lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** Preto ou branco, o que se ler melhor em cima desta cor. */
export const onTop = (hex: string) => (0.2126 * lin(part(hex, 0)) + 0.7152 * lin(part(hex, 1)) + 0.0722 * lin(part(hex, 2)) > 0.32 ? '#1f1b1c' : '#ffffff');

/** Letra, cor e fundo de um texto. O tamanho vem da peça onde está. */
export function textLook(k: Pick<Sticker, 'font' | 'color' | 'back' | 'align'>): { box: CSSProperties; ink: CSSProperties } {
  const f = FONTS[k.font ?? 0] ?? FONTS[0]!, color = k.color ?? '#ffffff', back = k.back ?? 0, tone = back === 1 ? onTop(color) : color, edge = onTop(color) === '#ffffff' ? '#ffffff' : '#1f1b1c';
  return {
    box: { fontFamily: `'${f.family}', Manrope, system-ui, sans-serif`, fontWeight: f.weight, lineHeight: 1.22, textAlign: k.align === 'esquerda' ? 'left' : k.align === 'direita' ? 'right' : 'center', ...f.look, ...(back && back < 3 && { lineHeight: 1.42 }) },
    ink: { color: f.glow && !back ? '#ffffff' : tone, ...(back === 1 && { backgroundColor: color }), ...(back === 2 && { backgroundColor: onTop(color) === '#ffffff' ? '#ffffffa6' : '#1f1b1c94' }), ...(back === 3 && { WebkitTextStroke: `.16em ${edge}`, paintOrder: 'stroke fill', strokeLinejoin: 'round', letterSpacing: '.01em', wordSpacing: '.14em' }), ...(!back && { textShadow: f.glow ? `0 0 .1em ${color}, 0 0 .3em ${color}, 0 0 .7em ${color}` : onTop(color) === '#ffffff' ? '0 0 .5em #ffffff73' : '0 .02em .08em #1311124d, 0 .04em .55em #13111280' }) },
  };
}
/** Quantos estilos cada autocolante tem. Um toque passa ao seguinte. */
export const SKINS: Partial<Record<StickerKind, number>> = { link: 4, mencao: 4, local: 4, tema: 4, hora: 4, tempo: 4, musica: 3, foto: 5, sondagem: 3, quiz: 3, pergunta: 3, escala: 3, contagem: 3, junta: 3, resposta: 3 };

/** As histórias antigas só guardavam a altura do autocolante. */
export const placeOf = (k: Pick<Sticker, 'x' | 'y' | 'size' | 'turn'>): CSSProperties => (k.x === undefined ? { left: '50%', top: `${14 + k.y * 58}%`, transform: 'translate(-50%, 0)' } : { left: `${k.x * 100}%`, top: `${k.y * 100}%`, transform: `translate(-50%, -50%) rotate(${k.turn ?? 0}deg) scale(${k.size ?? 1})` });
/** Tamanho com que uma imagem desta proporção tapa a tela toda, a partir de «cabe inteira». */
export const cover = (ratio: number) => Math.max((ratio * 16) / 9, 9 / 16 / ratio);
export const ratioOf = (m: Pick<MediaUse, 'w' | 'h'>) => (m.w && m.h ? m.w / m.h : 9 / 16);
/** Fotografias ao alto enchem a tela; as outras cabem inteiras, com as cores delas por trás. */
export const firstFrame = (m: Pick<MediaUse, 'w' | 'h'>, flip = false): Frame => { const r = ratioOf(m); return { x: 0.5, y: 0.5, turn: 0, size: r < 0.8 ? cover(r) : 1, ...(flip && { flip }) }; };
export const frameLook = (f: Frame, ratio: number): CSSProperties => ({ left: `${f.x * 100}%`, top: `${f.y * 100}%`, width: `min(100cqw, ${100 * ratio}cqh)`, aspectRatio: String(ratio), transform: `translate(-50%, -50%) rotate(${f.turn}deg) scale(${f.flip ? -f.size : f.size}, ${f.size})` });

/** Desenha um traço numa tela com `width` píxeis de largura. */
export function paint(c: CanvasRenderingContext2D, k: Stroke, width: number) {
  const u = width / 1000, w = k.w * u, p = k.p, n = p.length / 2, X = (i: number) => p[i * 2]! * u, Y = (i: number) => p[i * 2 + 1]! * u;
  c.save(); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = c.fillStyle = k.color; c.lineWidth = w;
  if (k.pen === 'cheio') { c.globalAlpha = Math.min(1, k.w / 100); c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.restore(); return; }
  if (!n) { c.restore(); return; }
  const line = () => { c.beginPath(); c.moveTo(X(0), Y(0)); if (n === 1) c.lineTo(X(0) + 0.01, Y(0)); for (let i = 1; i < n - 1; i++) c.quadraticCurveTo(X(i), Y(i), (X(i) + X(i + 1)) / 2, (Y(i) + Y(i + 1)) / 2); if (n > 1) c.lineTo(X(n - 1), Y(n - 1)); c.stroke(); };
  if (k.pen === 'borracha') c.globalCompositeOperation = 'destination-out';
  if (k.pen === 'marcador') { c.globalAlpha = 0.45; c.lineCap = 'square'; }
  if (k.pen === 'neon') { c.shadowColor = k.color; c.shadowBlur = w * 1.8; line(); line(); c.strokeStyle = '#ffffff'; c.shadowBlur = w * 0.6; c.lineWidth = w * 0.45; }
  line();
  if (k.pen === 'seta' && n > 1) { let i = n - 1; while (i > 0 && Math.hypot(X(n - 1) - X(i), Y(n - 1) - Y(i)) < w * 3) i--; const a = Math.atan2(Y(n - 1) - Y(i), X(n - 1) - X(i)), far = w * 3.6; c.beginPath(); for (const d of [2.55, -2.55]) { c.moveTo(X(n - 1), Y(n - 1)); c.lineTo(X(n - 1) + Math.cos(a + d) * far, Y(n - 1) + Math.sin(a + d) * far); } c.stroke(); }
  c.restore();
}
