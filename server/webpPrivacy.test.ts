// @vitest-environment node
import { expect,it } from 'vitest';
import {privateWebp,WEBP_MAX} from './webpPrivacy';
const c=(type:string,bytes:Buffer|string)=>{const b=Buffer.from(bytes),out=Buffer.alloc(8+b.length+(b.length&1));out.write(type);out.writeUInt32LE(b.length,4);b.copy(out,8);return out;};
const riff=(...chunks:Buffer[])=>{const h=Buffer.alloc(12);h.write('RIFF');h.writeUInt32LE(4+chunks.reduce((n,x)=>n+x.length,0),4);h.write('WEBP',8);return Buffer.concat([h,...chunks]);};
const ext=(flag:number)=>c('VP8X',Buffer.from([flag,0,0,0,0,0,0,0,0,0]));
const img=c('VP8L',Buffer.from([47,0,0,0,0,0]));
const filtered=async (b:Buffer,budget=b.length)=>{const got=[];async function* parts(){for(let i=0;i<b.length;i+=7)yield b.subarray(i,i+7);}for await(const k of privateWebp(parts(),budget))got.push(k);return Buffer.concat(got);};
it('remove EXIF/XMP, corrige flags e tamanho RIFF e conserva o bitstream',async()=>{
 expect(await filtered(riff(ext(12),img,c('EXIF','gps'),c('XMP ','local')))).toEqual(riff(ext(0),img));
 const simple=riff(img);expect(await filtered(simple)).toEqual(simple);
});
it('mantém animação e transparência, recusa metadata fora da estrutura',async()=>{
 const frame=c('ANMF',Buffer.concat([Buffer.alloc(16),img])),anim=c('ANIM',Buffer.alloc(6));expect(await filtered(riff(ext(30),anim,frame,c('XMP ','teste'),c('EXIF','gps')))).toEqual(riff(ext(18),anim,frame));
 await expect(filtered(riff(ext(2),anim,c('ANMF',Buffer.concat([Buffer.alloc(16),c('XMP ','x')]))))).rejects.toThrow();
});
it('recusa tamanho, orçamento, truncamento e alteração de credenciais',async()=>{
 const signed=riff(ext(0),img,c('C2PA','prova'));expect(await filtered(signed)).toEqual(signed);
 await expect(filtered(riff(ext(8),img,c('EXIF','gps'),c('C2PA','prova')))).rejects.toThrow();
 await expect(filtered(signed.subarray(0,-1))).rejects.toThrow();await expect(filtered(signed,signed.length-1)).rejects.toThrow();expect(WEBP_MAX).toBe(12*1024*1024);
});
