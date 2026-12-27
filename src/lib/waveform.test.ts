import {afterEach,expect,it,vi} from 'vitest';
import {peaks} from './media';
afterEach(()=>vi.unstubAllGlobals());
it('carrega e partilha a análise de áudio só quando pedida e conserva a alternativa sem rede',async()=>{
 const fetch=vi.fn(async()=>new Response(new Uint8Array([0])));
 vi.stubGlobal('fetch',fetch);
 vi.stubGlobal('OfflineAudioContext',class{async decodeAudioData(){return {getChannelData:()=>new Float32Array(280).fill(0.5)}}});
 expect(fetch).not.toHaveBeenCalled();
 const [a,b]=await Promise.all([peaks('sintetico','/media/a'),peaks('sintetico','/media/a')]);
 expect(a).toHaveLength(28);expect(a).toEqual(b);expect(fetch).toHaveBeenCalledTimes(1);
 fetch.mockRejectedValueOnce(new Error('sem rede'));expect(await peaks('sem-rede','/media/b')).toBeUndefined();
});
