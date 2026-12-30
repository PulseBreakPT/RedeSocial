// Efeitos da câmara: a imagem passa por uma tela antes de ser gravada. Não há reconhecimento de caras nem nada sai do aparelho.
import { canFilter } from './montagem';

type Draw = (g: CanvasRenderingContext2D, v: CanvasImageSource, w: number, h: number) => void;
const tint = (filter: string): Draw => (g, v, w, h) => { g.filter = filter; g.drawImage(v, 0, 0, w, h); };
/** [id, nome, precisa de filtros na tela, como se desenha] */
const ALL: [string, string, boolean, Draw][] = [
  ['pb', 'Preto e branco', true, tint('grayscale(1) contrast(1.15)')], ['quente', 'Quente', true, tint('sepia(.24) saturate(1.3) brightness(1.04)')], ['frio', 'Frio', true, tint('hue-rotate(-12deg) saturate(.9) brightness(1.05)')], ['filme', 'Filme', true, tint('contrast(.92) saturate(.8) brightness(1.08) sepia(.12)')], ['forte', 'Contraste', true, tint('contrast(1.35) saturate(1.2)')],
  // Metade da imagem repete-se do outro lado.
  ['espelho', 'Espelho', false, (g, v, w, h) => { g.drawImage(v, 0, 0, w, h); g.save(); g.beginPath(); g.rect(w / 2, 0, w / 2, h); g.clip(); g.translate(w, 0); g.scale(-1, 1); g.drawImage(v, 0, 0, w, h); g.restore(); }],
  // O que estava antes demora a desaparecer.
  ['rasto', 'Rasto', false, (g, v, w, h) => { g.globalAlpha = 0.22; g.drawImage(v, 0, 0, w, h); }],
  // Três faixas da mesma imagem.
  ['trio', 'Três vezes', false, (g, v, w, h) => { for (let i = 0; i < 3; i++) { g.save(); g.beginPath(); g.rect(0, (h / 3) * i, w, h / 3); g.clip(); g.drawImage(v, 0, (h / 3) * (i - 1), w, h); g.restore(); } }],
];
export const effects = () => ALL.filter(([, , needs]) => !needs || canFilter());
/** Desenha a câmara na tela, com o efeito que estiver escolhido em cada momento. */
export function through(v: HTMLVideoElement, cv: HTMLCanvasElement, chosen: () => string) {
  const g = cv.getContext('2d', { alpha: false })!; let live = true;
  const step = () => {
    if (!live) return;
    if (v.videoWidth) { if (cv.width !== v.videoWidth || cv.height !== v.videoHeight) { cv.width = v.videoWidth; cv.height = v.videoHeight; } g.filter = 'none'; g.globalAlpha = 1; const fx = ALL.find(([k]) => k === chosen()); if (fx) fx[3](g, v, cv.width, cv.height); else g.drawImage(v, 0, 0, cv.width, cv.height); }
    requestAnimationFrame(step);
  };
  step(); return () => { live = false; };
}
