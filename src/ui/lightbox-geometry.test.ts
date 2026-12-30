import {describe,expect,it} from 'vitest';
import {photoGeometry} from './lightbox-geometry';
describe('limites da fotografia rodada no visualizador',()=>{
 const cases=[
  [
    360,
    720,
    360,
    800,
    90,
    3,
    {
      "fit": 0.5,
      "x": 360,
      "y": 0
    }
  ],
  [
    360,
    720,
    360,
    800,
    270,
    3,
    {
      "fit": 0.5,
      "x": 360,
      "y": 0
    }
  ],
  [
    800,
    360,
    800,
    360,
    90,
    3,
    {
      "fit": 0.45,
      "x": 0,
      "y": 360
    }
  ],
  [
    360,
    720,
    360,
    800,
    0,
    3,
    {
      "fit": 1,
      "x": 360,
      "y": 680
    }
  ],
  [
    360,
    720,
    360,
    800,
    180,
    3,
    {
      "fit": 1,
      "x": 360,
      "y": 680
    }
  ],
  [
    200,
    200,
    360,
    800,
    90,
    2,
    {
      "fit": 1,
      "x": 20,
      "y": 0
    }
  ],
  [
    360,
    720,
    360,
    800,
    90,
    1,
    {
      "fit": 0.5,
      "x": 0,
      "y": 0
    }
  ],
  [
    0,
    0,
    360,
    800,
    90,
    3,
    {
      "fit": 1,
      "x": 0,
      "y": 0
    }
  ],
  [
    360,
    720,
    0,
    0,
    90,
    3,
    {
      "fit": 1,
      "x": 0,
      "y": 0
    }
  ]
] as const;
 it.each(cases)('geometria %s × %s, palco %s × %s, rotação %s, zoom %s',(w,h,sw,sh,turn,z,want)=>{
  const got=photoGeometry(w,h,sw,sh,turn,z);
  expect(got.fit).toBeCloseTo(want.fit);
  expect(got.x).toBeCloseTo(want.x);
  expect(got.y).toBeCloseTo(want.y);
 });
});
