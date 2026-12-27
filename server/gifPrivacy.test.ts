// @vitest-environment node
import {expect,it} from 'vitest';
import {privateGif} from './gifPrivacy';
const gif=Buffer.from('R0lGODlhAQABAPAAABFmqgAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==','base64');
const comment=(s:string)=>Buffer.concat([Buffer.from([33,254,s.length]),Buffer.from(s),Buffer.from([0])]);
const app=(id:string,s:string)=>Buffer.concat([Buffer.from([33,255,11]),Buffer.from(id),Buffer.from([s.length]),Buffer.from(s),Buffer.from([0])]);
const insert=(...chunks:Buffer[])=>Buffer.concat([gif.subarray(0,-1),...chunks,gif.subarray(-1)]);
async function filtered(b:Buffer){const got=[];async function* parts(){for(let i=0;i<b.length;i+=7)yield b.subarray(i,i+7);}for await(const k of privateGif(parts(),b.length))got.push(k);return Buffer.concat(got);}
it('remove comentários e XMP sem modificar quadros, mantém repetição',async()=>{expect(await filtered(insert(comment('geo sintetico'),app('XMP DataXMP','metadado')))).toEqual(gif);const repeat=Buffer.from([33,255,11,...Buffer.from('NETSCAPE2.0'),3,1,0,0,0]);expect(await filtered(insert(repeat,comment('geo')))).toEqual(insert(repeat));});
it('recusa truncamento, extensão desconhecida, dados finais e alteração de credenciais',async()=>{for(const bad of [gif.subarray(0,-1),Buffer.concat([gif,Buffer.from('extra')]),insert(app('UNKNOWNAUTH','gps')),insert(app('NETSCAPE2.0','gps')),insert(app('C2PA_GIF123','prova'),comment('geo'))])await expect(filtered(bad)).rejects.toThrow();});
