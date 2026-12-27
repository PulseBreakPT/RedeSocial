import {afterEach,expect,it,vi} from 'vitest';
import {toneOf} from './media';
afterEach(()=>vi.restoreAllMocks());
it('mantém a miniatura opcional quando o aparelho não consegue descodificar',async()=>{
 const decode=vi.fn(async()=>{throw new Error('incompatível');});
 vi.stubGlobal('createImageBitmap',decode);
 try{expect(await toneOf(new Blob(['sintético']))).toBeUndefined();expect(decode).toHaveBeenCalledTimes(1);}finally{vi.unstubAllGlobals();}
});
