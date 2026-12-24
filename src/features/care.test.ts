import { describe, expect, it } from 'vitest';
import { night } from '../lib/prefs';
import { strength } from '../pages/Entry';
import { host, toPage } from './care-extras';

describe('os dados para ler', () => {
  it('mostra os textos, os mais novos primeiro, e nunca deixa passar código', () => {
    const page = toPage({ feitoEm: '2026-06-10T12:00:00Z', conta: { name: 'Ana <b>', handle: 'ana', birth: '1990-05-05' }, amigos: ['rui', undefined], publicacoes: [{ at: 1, text: 'Antiga' }, { at: 2, text: '<script>alert(1)</script>' }, { at: 3, text: ' ' }] });
    expect(page).toContain('Ana &lt;b&gt;'); expect(page).not.toContain('<script'); expect(page.indexOf('alert(1)')).toBeLessThan(page.indexOf('Antiga')); expect(page).toContain('@rui'); expect(page).toContain('<small>2</small>'); expect(page).not.toContain('Comentários');
  });
  it('diz quando não há nada', () => expect(toPage({ feitoEm: '2026-06-10T12:00:00Z' })).toContain('Não há nada'));
});
it('o endereço da fonte lê-se depressa', () => { expect(host('https://www.exemplo.pt/a/b?c=1')).toBe('exemplo.pt'); expect(host('isto não')).toBe('isto não'); });
it('o tema da noite atravessa a meia-noite', () => { expect([19, 20, 3, 7].map((h) => night({ from: 20, to: 7 }, h))).toEqual([false, true, true, false]); expect([0, 1, 5, 6].map((h) => night({ from: 1, to: 6 }, h))).toEqual([false, true, true, false]); });
it('a força da palavra-passe conta o tamanho e a mistura', () => { expect(['curta', '12345678', 'ana.silva99', 'melancia', 'Sardinha7', 'Sardinha-na-7', 'quatro palavras soltas aqui', 'Quatro palavras 4 soltas!'].map((p) => strength(p, 'ana.silva'))).toEqual([0, 0, 0, 0, 2, 3, 3, 3]); });
