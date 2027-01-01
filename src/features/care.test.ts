import { describe, expect, it, vi } from 'vitest';
import { getPrefs, night, nextTone, setPrefs, setTone, START, sunless, tone } from '../lib/prefs';
import { strength } from '../pages/Entry';
import { host, toPage } from './care-extras';

describe('os dados para ler', () => {
  it('mostra os textos, os mais novos primeiro, e nunca deixa passar código', () => {
    const page = toPage({ feitoEm: '2026-06-10T12:00:00Z', conta: { name: 'Ana <b>', handle: 'ana', birth: '1990-05-05' }, amigos: ['rui', undefined], publicacoes: [{ at: 1, text: 'Antiga' }, { at: 2, text: '<script>alert(1)</script>' }, { at: 3, text: ' ' }] });
    expect(page).toContain('Ana &lt;b&gt;'); expect(page).not.toContain('<script'); expect(page.indexOf('alert(1)')).toBeLessThan(page.indexOf('Antiga')); expect(page).toContain('@rui'); expect(page).toContain('<small>2</small>'); expect(page).not.toContain('Comentários');
  });
  it('inclui em anexo os campos que não tinham texto, mantendo HTML inerte',()=>{
 const page=toPage({feitoEm:'2026-06-10T12:00:00Z',votos:[{target:'p1',options:['<img src=x onerror=alert(1)>']}],tempo:[{secs:42}]});
 expect(page).toContain('<summary>votos</summary>');expect(page).toContain('<summary>tempo</summary>');expect(page).toContain('&lt;img src=x onerror=alert(1)&gt;');expect(page).not.toContain('<img');expect(page).toContain("default-src 'none'");
 });
  it('inclui comentários próprios de salas no resumo offline sem interpretar HTML',()=>{
    const page=toPage({feitoEm:'2026-06-10T12:00:00Z',comentariosDeSalas:[{id:'linha',room:'sala',at:2,text:'<img src=x>'}]});
    expect(page).toContain('Comentários que escreveste nas salas');expect(page).toContain('&lt;img src=x&gt;');expect(page).not.toContain('<img');expect(page).toContain('<summary>comentariosDeSalas</summary>');
  });
  it('diz quando não há nada', () => expect(toPage({ feitoEm: '2026-06-10T12:00:00Z' })).toContain('Não há nada'));
});
it('o endereço da fonte lê-se depressa', () => { expect(host('https://www.exemplo.pt/a/b?c=1')).toBe('exemplo.pt'); expect(host('isto não')).toBe('isto não'); });
it('o tema da noite atravessa a meia-noite', () => { expect([19, 20, 3, 7].map((h) => night({ from: 20, to: 7 }, h))).toEqual([false, true, true, false]); expect([0, 1, 5, 6].map((h) => night({ from: 1, to: 6 }, h))).toEqual([false, true, true, false]); });
it('a força da palavra-passe conta o tamanho e a mistura', () => { expect(['curta', '12345678', 'ana.silva99', 'melancia', 'Sardinha7', 'Sardinha-na-7', 'quatro palavras soltas aqui', 'Quatro palavras 4 soltas!'].map((p) => strength(p, 'ana.silva'))).toEqual([0, 0, 0, 0, 2, 3, 3, 3]); });
it('há claro e escuro; o claro antigo vale pelo de agora e, escurecendo sozinho, volta a ser dia', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  expect((['misto', 'light', 'dark', 'auto'] as const).map((theme) => tone({ ...START, theme }))).toEqual(['misto', 'misto', 'dark', 'misto']);
  vi.stubGlobal('matchMedia', () => ({ matches: true })); expect(tone({ ...START, theme: 'auto' })).toBe('dark'); expect(tone(START)).toBe('misto'); vi.unstubAllGlobals();
  const h = new Date().getHours(), away = { ...START, theme: 'noite' as const, from: (h + 2) % 24, to: (h + 3) % 24 };
  expect(tone(away)).toBe('misto'); expect(tone({ ...away, from: h, to: (h + 1) % 24 })).toBe('dark');
  expect((['misto', 'dark', 'light'] as const).map((theme) => nextTone({ ...START, theme }))).toEqual(['dark', 'misto', 'dark']);
});

it('com o sol, escurece quando ele se põe e clareia quando nasce', () => {
  expect([3, 12, 17, 23].map((h) => sunless(new Date(2027, 5, 20, h)))).toEqual([true, false, false, true]);
  expect([6, 12, 15, 19].map((h) => sunless(new Date(2027, 11, 20, h)))).toEqual([true, false, false, true]);
});

it('trocar à mão não desliga o automático: vale até ele lá chegar sozinho', () => {
  vi.useFakeTimers(); vi.setSystemTime(new Date(2027, 5, 20, 12));
  setPrefs({ ...START, theme: 'sol' }); expect(tone()).toBe('misto');
  setTone('dark'); expect([getPrefs().theme, getPrefs().hold, tone()]).toEqual(['sol', 'dark', 'dark']);
  setTone('misto'); expect([getPrefs().hold, tone()]).toEqual(['', 'misto']);
  setPrefs({ theme: 'dark', hold: 'misto' }); expect(tone()).toBe('dark');
  setTone('misto'); expect([getPrefs().theme, getPrefs().hold]).toEqual(['misto', '']);
  setPrefs(START); vi.useRealTimers();
});

it('quem abre no escuro consegue passar ao claro sem recarregar', () => {
  const html = document.documentElement; html.dataset.abre = 'dentro inicio escura';
  setPrefs({ theme: 'misto' }); setTone('dark'); expect(html.dataset.abre).toBe('dentro inicio escura');
  setTone('misto'); expect(html.dataset.abre).toBe('dentro inicio'); delete html.dataset.abre; setPrefs(START);
});
