import { Fault } from '../core/schema';
import { WEBP_MAX as JPEG_MAX } from './webpPrivacy';
const invalid=()=>new Fault('Este JPEG está incompleto ou usa uma variante não aceite. Exporta novamente a imagem.');
const metadata=()=>new Fault('Este JPEG contém metadados ou miniaturas incorporadas. Envia uma cópia com a informação privada removida.');
const prefix=(b:Buffer,s:string)=>b.subarray(0,s.length).equals(Buffer.from(s,'latin1'));
/** Não modifica JPEG: o cliente normal recria os pixels e o servidor rejeita
 * segmentos que podem transportar EXIF/XMP/IPTC ou miniaturas antigas.
 * Percorre todos os scans (incluindo progressivos), sem descodificar os pixels.
 * Perfis ICC e manifestos JUMBF preservam informação de cor/origem, não são anonimização.
 */
export async function* privateJpeg(source:AsyncIterable<Buffer>,budget:number):AsyncGenerator<Buffer>{
 const parts:Buffer[]=[];let total=0;for await(const b of source){total+=b.length;if(total>Math.min(JPEG_MAX,budget))throw new Fault('As fotografias JPEG podem ter até 12 MB. Reduz a imagem antes de a enviar.','limite');parts.push(b);}
 const input=Buffer.concat(parts,total);
 if(total<4||input[0]!==255||input[1]!==216)throw invalid();
 let p=2,scanning=false,sawFrame=false,sawScan=false,blocks=0;
 while(p<total){
  if(scanning){
   const start=input.indexOf(255,p);if(start<0)throw invalid();p=start+1;
   while(p<total&&input[p]===255)p++;
   if(p>=total)throw invalid();
   const marker=input[p]!;
   if(marker===0||(marker>=208&&marker<=215)){p++;continue;}
   p=start;scanning=false;
  }
  if(++blocks>65536||input[p++]!==255)throw invalid();
  while(p<total&&input[p]===255)p++;
  const marker=input[p++];if(marker===undefined)throw invalid();
  if(marker===217){if(!sawFrame||!sawScan||p!==total)throw invalid();yield input;return;}
  if(marker===0||marker===216||(marker>=208&&marker<=215)||p+2>total)throw invalid();
  const length=input.readUInt16BE(p);if(length<2||p+length>total)throw invalid();const data=input.subarray(p+2,p+length);p+=length;
  if(marker===224){if(data.length!==14||!prefix(data,'JFIF\0')||data[12]!==0||data[13]!==0)throw metadata();}
  else if(marker===226){if(data.length<14||!prefix(data,'ICC_PROFILE\0'))throw metadata();}
  else if(marker===235){if(data.length<4||!prefix(data,'JP'))throw metadata();}
  else if(marker===238){if(data.length!==12||!prefix(data,'Adobe'))throw metadata();}
  else if(marker>=224&&marker<=239||marker===254)throw metadata();
  else if(marker===192||marker===193||marker===194){if(sawFrame||data.length<6)throw invalid();sawFrame=true;}
  else if(marker===218){if(!sawFrame||data.length<6)throw invalid();sawScan=true;scanning=true;}
  else if(![196,219,221,220].includes(marker))throw invalid();
 }
 throw invalid();
}
