import { Fault } from '../core/schema';
export const WEBP_MAX=12*1024*1024;
const invalid=()=>new Fault('Este WebP está incompleto ou é inválido. Exporta novamente a imagem.');
const tooLarge=()=>new Fault('As fotografias WebP podem ter até 12 MB. Reduz a imagem antes de a enviar.','limite');
/** Remove somente EXIF/XMP de nível RIFF, sem descodificar pixels nem perder quadros.
 * O cabeçalho RIFF tem de conhecer o tamanho final; limita-se a memória antes de acumular.
 */
export async function* privateWebp(source:AsyncIterable<Buffer>,budget:number):AsyncGenerator<Buffer>{
 if(budget>WEBP_MAX)budget=WEBP_MAX;
 const parts:Buffer[]=[];let total=0;
 for await(const b of source){total+=b.length;if(total>budget)throw tooLarge();parts.push(b);}
 const input=Buffer.concat(parts,total);
 if(total<20||input.toString('latin1',0,4)!=='RIFF'||input.toString('latin1',8,12)!=='WEBP'||input.readUInt32LE(4)!==total-8)throw invalid();
 const keep:Buffer[]=[];let metadata=0,flags=0,extended=false,signed=false,frames=0,image=0,anim=false,amount=4,blocks=0;
 for(let p=12;p<total;){
  if(++blocks>65536||p+8>total)throw invalid();
  const type=input.toString('latin1',p,p+4),size=input.readUInt32LE(p+4),end=p+8+size+(size&1);
  if(end>total||((size&1)&&input[end-1]!==0))throw invalid();
  const chunk=input.subarray(p,end);
  if(type==='VP8X'){if(extended||p!==12||size!==10)throw invalid();extended=true;flags=chunk[8]!;}
  if(type==='VP8 '||type==='VP8L')image++;
  if(type==='ANIM'){if(size!==6)throw invalid();anim=true;}
  if(type==='ANMF'){
   if(size<24)throw invalid();frames++;
   // Um quadro contém sub-blocos de imagem, não metadados. Recusa os conhecidos nestes locais.
   let frameImage=0;for(let q=p+24;q<p+8+size;){if(q+8>p+8+size)throw invalid();const name=input.toString('latin1',q,q+4),n=input.readUInt32LE(q+4),next=q+8+n+(n&1);if(name==='VP8 '||name==='VP8L')frameImage++;if(next>p+8+size||((n&1)&&input[next-1]!==0)||name==='EXIF'||name==='XMP '||name==='C2PA')throw invalid();q=next;}if(frameImage!==1)throw invalid();
  }
  if(type==='C2PA')signed=true;
  if(type==='EXIF'||type==='XMP '){metadata|=type==='EXIF'?8:4;}else{keep.push(chunk);amount+=chunk.length;}
  p=end;
 }
 if(!(image||frames)||((metadata||frames||anim)&&!extended)||(frames>0&&(!anim||!(flags&2)))||(image>0&&frames>0))throw invalid();
 if(metadata&&signed)throw new Fault('Esta imagem WebP contém metadados e credenciais de origem. Revê uma cópia antes de publicar.');
 if(!metadata){if(flags&12)throw invalid();yield input;return;}
 const header=Buffer.from(input.subarray(0,12));header.writeUInt32LE(amount,4);yield header;
 for(const chunk of keep){if(chunk.toString('latin1',0,4)==='VP8X'){const clean=Buffer.from(chunk);clean[8]=clean[8]!&~12;yield clean;}else yield chunk;}
}
