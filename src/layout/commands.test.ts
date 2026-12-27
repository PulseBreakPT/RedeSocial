import { beforeEach, expect, it } from 'vitest';
import { aiming } from '../ui/aim';
import { inThrees, tidyPhone } from '../lib/util';
import { toneImage } from '../lib/tone';
import { byUse, DO, match, PLACES, used } from './commands';
import { clearPrivateBrowserState } from '../lib/privateBrowser';

const best = (q: string) => [...DO, ...PLACES('rita')].map((k) => ({ id: k.id, n: match(q, k.label, k.also ?? '') })).sort((a, b) => b.n - a.n)[0]!;
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); clearPrivateBrowserState(); });
it('a paleta percebe acentos a menos, outros nomes e uma letra trocada', () => {
  for (const [q, id] of [['definicoes', 'definicoes'], ['config', 'definicoes'], ['grupos', 'comunidades'], ['mensagnes', 'mensagens'], ['mensgens', 'mensagens'], ['video', 'videos'], ['filmar', 'gravar'], ['inicio', 'inicio']] as const) expect([q, best(q).id]).toEqual([q, id]);
  expect(best('xyzw').n).toBe(0); expect(match('', 'Início')).toBe(0);
});
it('o que se usa mais sobe apenas na sessão, sem histórico persistente ou cruzamento de contas', () => {
  expect(byUse(DO)[0]!.id).toBe('publicar'); used('atalhos'); used('atalhos'); used('foto'); expect(byUse(DO).slice(0, 3).map((k) => k.id)).toEqual(['atalhos', 'foto', 'publicar']);
  expect(localStorage.getItem('largo:usos')).toBeNull(); expect(sessionStorage.getItem('largo:usos')).toBeNull();
  localStorage.setItem('largo:usos','{estragado'); sessionStorage.setItem('largo:usos','{"foto":1000}'); expect(byUse(DO)[0]!.id).toBe('atalhos');
  clearPrivateBrowserState(); expect(byUse(DO)[0]!.id).toBe('publicar'); expect(localStorage.getItem('largo:usos')).toBeNull(); expect(sessionStorage.getItem('largo:usos')).toBeNull();
  used('foto'); expect(byUse(DO)[0]!.id).toBe('foto'); clearPrivateBrowserState(); expect(byUse(DO)[0]!.id).toBe('publicar');
});
it('o triângulo seguro deixa ir na diagonal e fecha para o lado contrário', () => {
  const box = { left: 200, top: 50, right: 400, bottom: 300 }; expect(aiming([100, 60], [150, 120], box)).toBe(true); expect(aiming([100, 60], [60, 60], box)).toBe(false); expect(aiming([100, 60], [110, 280], box)).toBe(false);
});
it('aceita números e códigos escritos de qualquer maneira e devolve-os arrumados', () => {
  expect(tidyPhone('912345678')).toBe('912 345 678'); expect(tidyPhone('00351 912-345-678')).toBe('+351 912 345 678'); expect(tidyPhone(' ana@largo.pt ')).toBe('ana@largo.pt'); expect(tidyPhone('+44 7700 900123')).toBe('+447700900123'); expect(tidyPhone('rita')).toBe('rita');
  expect(inThrees('123456')).toBe('123 456'); expect(inThrees('123 ')).toBe('123'); expect(inThrees('abcd-1234')).toBe('abcd-1234');
});
it('a prévia desfocada só aceita doze cores', () => { expect(toneImage('00ff80'.repeat(12))).toMatch(/^url\("data:image\/bmp;base64,/); expect(toneImage('url(x)')).toBeUndefined(); });
