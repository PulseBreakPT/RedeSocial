import { afterEach, expect, it, vi } from 'vitest';
import { translate } from './translate';

afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();});

it('traduz no dispositivo mesmo quando a publicação pertence a outra pessoa',async()=>{
  const run=vi.fn(async()=> 'local result');
  vi.stubGlobal('Translator',{availability:async()=> 'available',create:async()=>({translate:run})});
  vi.stubGlobal('LanguageDetector',undefined);
  expect(await translate('Texto sintético','en','pt','public-post-id')).toBe('local result');
  expect(run).toHaveBeenCalledWith('Texto sintético',expect.objectContaining({signal:expect.any(AbortSignal)}));
});
it('não faz fallback de rede, mesmo com ID de publicação pública',async()=>{
  vi.stubGlobal('Translator',undefined);vi.stubGlobal('LanguageDetector',undefined);
  const fetch=vi.fn();vi.stubGlobal('fetch',fetch);
  await expect(translate('Pessoa exemplo pessoa@example.invalid','en','pt','public-post-id')).rejects.toThrow();
  expect(fetch).not.toHaveBeenCalled();
});

it('continua com a língua conhecida quando o detetor fica bloqueado',async()=>{
  vi.useFakeTimers();
  const run=vi.fn(async()=> 'local result');
  vi.stubGlobal('LanguageDetector',{create:()=>new Promise(()=>{})});
  vi.stubGlobal('Translator',{availability:async()=> 'available',create:async()=>({translate:run})});
  let result:string|undefined;
  const task=translate('Texto sintético','en','pt').then(value=>{result=value;});
  await vi.advanceTimersByTimeAsync(3000);
  expect(result).toBe('local result');
  await task;
});
it('termina quando availability não responde e não abre o modelo nem recorre à rede',async()=>{
  vi.useFakeTimers();
  const create=vi.fn(); const fetch=vi.fn();
  vi.stubGlobal('LanguageDetector',undefined);
  vi.stubGlobal('Translator',{availability:()=>new Promise(()=>{}),create});
  vi.stubGlobal('fetch',fetch);
  let failed=false;
  const task=translate('Texto sintético','en','pt').catch(()=>{failed=true;});
  await vi.advanceTimersByTimeAsync(12000);
  expect(failed).toBe(true);
  await task;
  expect(create).not.toHaveBeenCalled();expect(fetch).not.toHaveBeenCalled();
});
it('liberta um tradutor criado depois do limite sem lhe entregar texto',async()=>{
  vi.useFakeTimers();
  const run=vi.fn();const destroy=vi.fn();
  let resolve!: (model:{translate:typeof run;destroy:typeof destroy})=>void;
  const open=new Promise<{translate:typeof run;destroy:typeof destroy}>(r=>{resolve=r;});
  vi.stubGlobal('LanguageDetector',undefined);
  vi.stubGlobal('Translator',{availability:async()=> 'available',create:()=>open});
  let failed=false;
  const task=translate('Texto sintético','en','pt').catch(()=>{failed=true;});
  await vi.advanceTimersByTimeAsync(12000);
  expect(failed).toBe(true);
  await task;
  resolve({translate:run,destroy});
  await vi.advanceTimersByTimeAsync(0);
  expect(run).not.toHaveBeenCalled();expect(destroy).toHaveBeenCalledTimes(1);
});
it('aborta o tradutor em execução e liberta o modelo mesmo que ignore o sinal',async()=>{
  vi.useFakeTimers();
  let signal:AbortSignal|undefined;
  const destroy=vi.fn();
  const run=vi.fn((_text:string,o?:{signal:AbortSignal})=>{signal=o?.signal;return new Promise(()=>{});});
  vi.stubGlobal('LanguageDetector',undefined);
  vi.stubGlobal('Translator',{availability:async()=> 'available',create:async()=>({translate:run,destroy})});
  let failed=false;
  const task=translate('Texto sintético','en','pt').catch(()=>{failed=true;});
  await vi.advanceTimersByTimeAsync(12000);
  expect(failed).toBe(true);
  await task;
  expect(signal?.aborted).toBe(true);expect(destroy).toHaveBeenCalledTimes(1);
});
it('um prazo expirado não cancela uma tradução simultânea com modelo próprio',async()=>{
  vi.useFakeTimers();
  const closeFirst=vi.fn(),closeSecond=vi.fn();
  const firstModel={translate:()=>new Promise(()=>{}),destroy:closeFirst};
  const secondModel={translate:async()=> 'second',destroy:closeSecond};
  const create=vi.fn().mockResolvedValueOnce(firstModel).mockResolvedValueOnce(secondModel);
  vi.stubGlobal('LanguageDetector',undefined);
  vi.stubGlobal('Translator',{availability:async()=> 'available',create});
  let failed=false;
  const first=translate('Texto A','en','pt').catch(()=>{failed=true;});
  expect(await translate('Texto B','en','pt')).toBe('second');
  expect(closeFirst).not.toHaveBeenCalled();expect(closeSecond).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(12000);
  expect(failed).toBe(true);
  await first;
  expect(closeFirst).toHaveBeenCalledTimes(1);expect(closeSecond).toHaveBeenCalledTimes(1);
});
it('não cria um modelo quando a verificação de disponibilidade termina tarde',async()=>{
  vi.useFakeTimers();
  let resolve!: (value:string)=>void;
  const availability=new Promise<string>(r=>{resolve=r;});
  const create=vi.fn();
  vi.stubGlobal('LanguageDetector',undefined);
  vi.stubGlobal('Translator',{availability:()=>availability,create});
  let failed=false;
  const task=translate('Texto sintético','en','pt').catch(()=>{failed=true;});
  await vi.advanceTimersByTimeAsync(12000);
  expect(failed).toBe(true);
  await task;
  resolve('available');
  await vi.advanceTimersByTimeAsync(0);
  expect(create).not.toHaveBeenCalled();
});
