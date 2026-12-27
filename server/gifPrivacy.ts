import { Fault } from '../core/schema';
import { WEBP_MAX as GIF_MAX } from './webpPrivacy';
const invalid=()=>new Fault('Este GIF está incompleto ou é inválido. Exporta novamente a imagem.');
/** Remove comentários e XMP sem ler pixels ou alterar a sequência de quadros.
 * Preserva extensões de apresentação, repetição e origem; recusa extensões desconhecidas.
 */
export async function* privateGif(source:AsyncIterable<Buffer>,budget:number):AsyncGenerator<Buffer>{
 const parts:Buffer[]=[];let total=0;for await(const b of source){total+=b.length;if(total>Math.min(GIF_MAX,budget))throw new Fault('Os GIF podem ter até 12 MB. Reduz a imagem antes de a enviar.','limite');parts.push(b);}
 const input=Buffer.concat(parts,total);
 if(total<14||!['GIF87a','GIF89a'].includes(input.toString('latin1',0,6)))throw invalid();
 let p=13,blocks=0,frames=0,removed=false,signed=false;const keep:Buffer[]=[];
 const require=(n:number)=>{if(n<0||p+n>total)throw invalid();};
 const table=(flags:number)=>{if(flags&128){const bytes=3*(1<<((flags&7)+1));require(bytes);p+=bytes;}};
 const subblocks=()=>{for(;;){require(1);const n=input[p++]!;if(n===0)return;require(n);p+=n;if(++blocks>100000)throw invalid();}};
 table(input[10]!);keep.push(input.subarray(0,p));
 while(p<total){
  if(++blocks>100000)throw invalid();const start=p,tag=input[p++]!;let drop=false;
  if(tag===0x3b){if(!frames||p!==total)throw invalid();keep.push(input.subarray(start,p));if(removed&&signed)throw new Fault('Este GIF contém metadados e credenciais de origem. Revê uma cópia antes de publicar.');yield*keep;return;}
  if(tag===0x2c){require(9);const flags=input[p+8]!;p+=9;table(flags);require(1);const lzw=input[p++]!;if(lzw<2||lzw>8)throw invalid();subblocks();frames++;}
  else if(tag===0x21){
   require(1);const label=input[p++]!;
   if(label===0xfe){drop=true;subblocks();}
   else if(label===0xf9){require(6);if(input[p]!==4||input[p+5]!==0)throw invalid();p+=6;}
   else if(label===0x01){require(13);if(input[p]!==12)throw invalid();p+=13;subblocks();}
   else if(label===0xff){require(12);if(input[p++]!==11)throw invalid();const app=input.toString('latin1',p,p+11);p+=11;drop=app==='XMP DataXMP';const origin=app.startsWith('C2PA_GIF');signed||=origin;if(!drop&&!origin&&!['NETSCAPE2.0','ANIMEXTS1.0','ICCRGBG1012'].includes(app))throw new Fault('Este GIF tem uma extensão não reconhecida. Exporta uma cópia sem metadados.');if(app==='NETSCAPE2.0'||app==='ANIMEXTS1.0'){require(5);if(input[p]!==3||input[p+1]!==1||input[p+4]!==0)throw invalid();p+=5;}else subblocks();}
   else throw invalid();
  }else throw invalid();
  if(drop)removed=true;else keep.push(input.subarray(start,p));
 }throw invalid();
}
