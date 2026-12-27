// @vitest-environment node
import { crc32 } from 'node:zlib';
import { expect, it } from 'vitest';
import { privatePng } from './pngPrivacy';
const image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGMQTFv1HwADzgIhJrqDlAAAAABJRU5ErkJggg==','base64');
const chunk=(type:string,data:string|Buffer)=>{const b=Buffer.from(data),out=Buffer.alloc(12+b.length);out.writeUInt32BE(b.length);out.write(type,4);b.copy(out,8);out.writeUInt32BE(crc32(out.subarray(4,-4)),out.length-4);return out;};
async function filtered(b:Buffer,budget=b.length,step=5){let out:Buffer[]=[];async function* parts(){for(let i=0;i<b.length;i+=step)yield b.subarray(i,i+step);}for await(const k of privatePng(parts(),budget))out.push(k);return Buffer.concat(out);}
it('remove EXIF e texto antes/depois de IDAT sem alterar píxeis, transparência ou CRC dos restantes',async()=>{
 const src=Buffer.concat([image.subarray(0,33),chunk('eXIf','GPS sintético'),chunk('iTXt','XMP sintético'),image.subarray(33,-12),chunk('tEXt','local sintético'),chunk('zTXt','texto comprimido'),image.subarray(-12)]);
 for(const step of [1,5,64,1000])expect(await filtered(src,src.length,step)).toEqual(image);
});
it('recusa CRC inválido, truncamento, bytes finais, orçamento e assinatura que seria alterada',async()=>{
 const invalid=Buffer.from(image);invalid[17]=invalid[17]!^1;
 for(const b of [invalid,image.subarray(0,-1),Buffer.concat([image,Buffer.from('extra')]),Buffer.concat([image.subarray(0,-12),chunk('caBX','assinatura'),chunk('eXIf','local'),image.subarray(-12)])])await expect(filtered(b)).rejects.toThrow();
 await expect(filtered(image,image.length-1)).rejects.toThrow();
 const signed=Buffer.concat([image.subarray(0,-12),chunk('caBX','assinatura sintética'),image.subarray(-12)]);expect(await filtered(signed)).toEqual(signed);
});
