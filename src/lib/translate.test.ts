import { afterEach, expect, it, vi } from 'vitest';
import { translate } from './translate';

afterEach(()=>vi.unstubAllGlobals());

it('traduz no dispositivo mesmo quando a publicação pertence a outra pessoa',async()=>{
  const run=vi.fn(async()=> 'local result');
  vi.stubGlobal('Translator',{availability:async()=> 'available',create:async()=>({translate:run})});
  vi.stubGlobal('LanguageDetector',undefined);
  expect(await translate('Texto sintético','en','pt','public-post-id')).toBe('local result');
  expect(run).toHaveBeenCalledWith('Texto sintético');
});
it('não faz fallback de rede, mesmo com ID de publicação pública',async()=>{
  vi.stubGlobal('Translator',undefined);vi.stubGlobal('LanguageDetector',undefined);
  const fetch=vi.fn();vi.stubGlobal('fetch',fetch);
  await expect(translate('Pessoa exemplo pessoa@example.invalid','en','pt','public-post-id')).rejects.toThrow();
  expect(fetch).not.toHaveBeenCalled();
});
