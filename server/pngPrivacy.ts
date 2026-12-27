import { crc32 } from 'node:zlib';
import { Fault } from '../core/schema';
const SIGNATURE=Buffer.from([137,80,78,71,13,10,26,10]);
const TEXT=new Set(['eXIf','tEXt','zTXt','iTXt']);
const invalid=()=>new Fault('Este PNG está incompleto ou é inválido. Exporta novamente a imagem.');
/**
 * Minimiza metadados pessoais em imagens PNG normais antes de as guardar.
 * Não descodifica pixels, não expande dados comprimidos nem altera transparência/APNG.
 * Valida estrutura, CRC e fim da imagem; conserva os outros blocos (não é anonimização).
 * Uma imagem assinada com blocos removíveis é recusada, não alterada silenciosamente.
 */
export async function* privatePng(source:AsyncIterable<Buffer>,budget:number):AsyncGenerator<Buffer>{
  const it=source[Symbol.asyncIterator]();let chunk:Buffer=Buffer.alloc(0),remaining=budget,ended=false;
  async function next(){
    while(!chunk.length&&!ended){const r=await it.next();if(r.done){ended=true;break;}chunk=Buffer.from(r.value.buffer,r.value.byteOffset,r.value.byteLength);}
    return chunk.length>0;
  }
  async function* take(n:number){
    if(!Number.isSafeInteger(n)||n<0||n>remaining)throw invalid();
    remaining-=n;
    while(n){if(!await next())throw invalid();const k=Math.min(n,chunk.length),out=chunk.subarray(0,k);chunk=chunk.subarray(k);n-=k;yield out;}
  }
  async function small(n:number){const pieces:Buffer[]=[];for await(const b of take(n))pieces.push(b);return Buffer.concat(pieces,n);}
  try{
    const sig=await small(8);if(!sig.equals(SIGNATURE))throw invalid();yield sig;
    let header=false,data=false,removed=false,signed=false,blocks=0;
    for(;;){
      if(++blocks>65536)throw invalid();
      const h=await small(8),len=h.readUInt32BE(0),type=h.toString('latin1',4),name=h.subarray(4);
      if(!/^[A-Za-z]{4}$/.test(type)||len>0x7fffffff||len+4>remaining)throw invalid();
      if(!header){if(type!=='IHDR'||len!==13)throw invalid();header=true;}else if(type==='IHDR')throw invalid();
      if(type==='IDAT')data=true;
      if(type==='IEND'&&(len!==0||!data))throw invalid();
      const drop=TEXT.has(type);removed||=drop;signed||=type==='caBX';
      if(removed&&signed)throw new Fault('Esta imagem PNG tem metadados e credenciais de origem. Revê os metadados numa cópia antes de a publicar.');
      let checksum=crc32(name);
      if(!drop)yield h;
      for await(const b of take(len)){checksum=crc32(b,checksum);if(!drop)yield b;}
      const crc=await small(4);if(checksum!==crc.readUInt32BE(0))throw invalid();if(!drop)yield crc;
      if(type==='IEND'){if(await next())throw invalid();return;}
    }
  }finally{await it.return?.();}
}
