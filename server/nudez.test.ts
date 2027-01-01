import { createReadStream, existsSync, readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { afterAll, expect, it } from 'vitest';
import { marca, medida, mexe, watcher } from './nudez';

const eyes = watcher(), at = (b: Buffer) => () => Readable.from([b]), photo = { id: 'x', owner: 'a', kind: 'foto' as const, mime: '', name: '', size: 1, at: 1 };
afterAll(() => eyes.close());
it('reconhece fotografias normais como normais', async () => {
  for (const f of ['src/api/fotos/gato.webp', 'src/art/amigos.webp']) { const v = await eyes.look(photo, () => createReadStream(f)); expect(v!.nu).toBeGreaterThanOrEqual(0); expect(v!.nu).toBeLessThan(45); expect(v!.marcas).toHaveLength(1); }
  expect(eyes.state().photos).toBe(true);
}, 60_000);
const draw = async (w: number, h: number, alpha = 1) => { const c = createCanvas(w, h), g = c.getContext('2d'); g.globalAlpha = alpha; g.drawImage(await loadImage(readFileSync('src/api/fotos/gato.webp')), 0, 0, w, h); return c; };
it('aceita transparência, imagens pequenas e compridas, em todos os formatos', async () => {
  const all = [(await draw(30, 30, 0.2)).toBuffer('image/png'), (await draw(1500, 300)).toBuffer('image/jpeg'), (await draw(300, 1500)).toBuffer('image/webp')];
  expect(all.map(medida)).toEqual([[30, 30], [1500, 300], [300, 1500]]); for (const b of all) expect((await eyes.look(photo, at(b)))!.nu).toBeLessThan(45);
}, 60_000);
it('a mesma fotografia mais pequena e comprimida dá quase o mesmo sinal; outra dá outro', async () => {
  const sign = async (b: Buffer) => BigInt(`0x${(await eyes.look(photo, at(b)))!.marcas![0]}`), far = (a: bigint, b: bigint) => (a ^ b).toString(2).replaceAll('0', '').length, big = await sign((await draw(1000, 1000)).toBuffer('image/png'));
  expect(far(big, await sign((await draw(320, 320)).toBuffer('image/jpeg', 40)))).toBeLessThanOrEqual(5); expect(far(big, await sign(readFileSync('src/art/amigos.webp')))).toBeGreaterThan(12); expect(marca(new Array(72).fill(9))).toBeUndefined();
}, 60_000);
it('uma imagem que diz ser enorme não chega a ser aberta', async () => { const b = (await draw(30, 30)).toBuffer('image/png'); b.writeUInt32BE(60_000, 16); b.writeUInt32BE(60_000, 20); expect(medida(b)).toEqual([60_000, 60_000]); expect(await eyes.look(photo, at(b))).toBeUndefined(); });
it('reconhece as imagens animadas, para não ver só a primeira', async () => { expect(mexe((await draw(30, 30)).toBuffer('image/png'))).toBe(false); expect(mexe(Buffer.concat([Buffer.from('GIF89a'), Buffer.from([0x21, 0xf9, 4, 0, 0, 0x21, 0xf9, 4])]))).toBe(true); expect(mexe(Buffer.from('RIFF0000WEBPVP8X0000000000ANIM'))).toBe(true); });
it('um ficheiro estragado não deita nada abaixo, e o seguinte é visto', async () => {
  expect(await eyes.look(photo, at(Buffer.from('isto não é uma imagem')))).toBeUndefined(); expect(await eyes.look({ ...photo, kind: 'audio' }, at(Buffer.from('x')))).toBeUndefined();
  expect((await eyes.look(photo, () => createReadStream('src/api/fotos/cafe.webp')))!.nu).toBeLessThan(45);
}, 60_000);
it('sem ffmpeg, um vídeo fica por verificar em vez de passar por limpo', async () => { const v = await eyes.look({ ...photo, kind: 'video' }, at(Buffer.from('não é vídeo'))); expect(v).toBeUndefined(); expect(existsSync('server/modelos/nudez.onnx')).toBe(true); });
