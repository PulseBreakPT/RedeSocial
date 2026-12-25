// BlurHash Wolt: calcula apenas em miniatura (32×32); nunca envia a imagem reduzida.
import { encode, decode, isBlurhashValid } from 'blurhash';
export async function makePreview(blob: Blob): Promise<string|undefined>{
 let bmp: ImageBitmap|undefined;
 try { bmp=await createImageBitmap(blob);const canvas=document.createElement('canvas');canvas.width=32;canvas.height=32;const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return;ctx.drawImage(bmp,0,0,32,32);return encode(ctx.getImageData(0,0,32,32).data,32,32,4,3); } catch { return undefined; } finally { bmp?.close(); }
}
export function previewUrl(hash:string):string|undefined{
 try { if(hash.length!==28||hash[0]!=='L'||!isBlurhashValid(hash).result)return;const c=document.createElement('canvas');c.width=32;c.height=32;const x=c.getContext('2d');if(!x)return;const image=x.createImageData(32,32);image.data.set(decode(hash,32,32));x.putImageData(image,0,0);return c.toDataURL('image/png'); } catch { return undefined; }
}
