// @vitest-environment jsdom
import { beforeEach, expect, it } from 'vitest';
import { setVoice, voices } from './voices';
beforeEach(() => { localStorage.clear(); voices.set({}); });
it('guarda o volume de cada pessoa neste aparelho e esquece quem volta ao normal', () => {
  setVoice('rui', 40); setVoice('eva', -5); expect(voices.get()).toEqual({ rui: 40, eva: 0 }); expect(JSON.parse(localStorage.getItem('largo:volumes')!)).toEqual({ rui: 40, eva: 0 });
  setVoice('rui', 100); expect(voices.get()).toEqual({ eva: 0 });
});
it('não cresce sem fim', () => { for (let n = 0; n < 90; n++) setVoice(`p${n}`, 50); expect(Object.keys(voices.get())).toHaveLength(60); expect(voices.get().p89).toBe(50); });
