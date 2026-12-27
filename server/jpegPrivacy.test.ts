// @vitest-environment node
import {expect,it} from 'vitest';
import {privateJpeg} from './jpegPrivacy';
const baseline=Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/2wBDAQMDAwQDBAgEBAgQCwkLEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBD/wAARCAACAAIDAREAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAAB//EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAUAQEAAAAAAAAAAAAAAAAAAAAI/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8ACiAH9//Z','base64'),progressive=Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/2wBDAQMDAwQDBAgEBAgQCwkLEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBD/wgARCAACAAIDAREAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAABv/EABQBAQAAAAAAAAAAAAAAAAAAAAf/2gAMAwEAAhADEAAAAQiAf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAQUCf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8Bf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQIBAT8Bf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEABj8Cf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAT8hf//aAAwDAQACAAMAAAAQn//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8Qf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQIBAT8Qf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAT8Qf//Z','base64');
const segment=(marker:number,body:string)=>{const data=Buffer.from(body),out=Buffer.alloc(data.length+4);out[0]=255;out[1]=marker;out.writeUInt16BE(data.length+2,2);data.copy(out,4);return out;};
async function filtered(b:Buffer,budget=b.length){const got=[];async function* parts(){for(let i=0;i<b.length;i+=7)yield b.subarray(i,i+7);}for await(const k of privateJpeg(parts(),budget))got.push(k);return Buffer.concat(got);}
it('preserva JPEG normal e progressivo válidos sem mudar bytes',async()=>{expect(await filtered(baseline)).toEqual(baseline);expect(await filtered(progressive)).toEqual(progressive);});
it('recusa EXIF, XMP, IPTC e comentários inclusive entre scans',async()=>{
 for(const marker of [225,237,254]){const before=Buffer.concat([baseline.subarray(0,2),segment(marker,'GPS sintético'),baseline.subarray(2)]);await expect(filtered(before)).rejects.toThrow(/metadados/);}
 const after=Buffer.concat([progressive.subarray(0,-2),segment(225,'GPS sintético'),progressive.subarray(-2)]);await expect(filtered(after)).rejects.toThrow(/metadados/);
});
it('recusa thumbnails antigos, truncamentos, comprimento inválido e bytes após EOI',async()=>{
 const thumb=Buffer.from(baseline);thumb[18]=1;await expect(filtered(thumb)).rejects.toThrow();
 for(const bad of [baseline.subarray(0,-1),Buffer.concat([baseline,Buffer.from('extra')]),Buffer.from([255,216,255,225,0,1,255,217])])await expect(filtered(bad)).rejects.toThrow();
 await expect(filtered(baseline,baseline.length-1)).rejects.toThrow();
});
