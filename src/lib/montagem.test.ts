import { expect, it } from 'vitest';
import { dark, FADE, frame, lasts, type Clip } from './montagem';

it('a tela segue a forma do primeiro clipe, em números pares e sem exageros', () => {
  expect(frame({ w: 1080, h: 1920 }, '')).toEqual({ w: 720, h: 1280 }); expect(frame({ w: 1920, h: 1080 }, '')).toEqual({ w: 1280, h: 720 }); expect(frame({ w: 100, h: 4000 }, '')).toEqual({ w: 720, h: 1280 });
  expect(frame({ w: 1920, h: 1080 }, 'quadrado')).toEqual({ w: 720, h: 720 }); expect(frame({ w: 1, h: 1 }, 'alto')).toEqual({ w: 720, h: 1280 }); const odd = frame({ w: 853, h: 480 }, ''); expect(odd.w % 2 + odd.h % 2).toBe(0);
});
it('esbate só entre clipes: o princípio e o fim do vídeo ficam limpos', () => {
  expect(dark(0, 4, true, false)).toBe(0); expect(dark(4, 4, false, true)).toBe(0); expect(dark(0, 4, false, false)).toBe(1); expect(dark(2, 4, false, false)).toBe(0); expect(dark(4 - FADE / 2, 4, true, false)).toBeCloseTo(0.5);
  expect(lasts({ from: 1.5, to: 4 } as Clip)).toBe(2.5);
});
