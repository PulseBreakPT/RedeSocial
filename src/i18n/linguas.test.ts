// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { NOTICE_MANY, NOTICE_TEXT } from '../../core/ctx';
import { phrases } from '../../scripts/frases.mjs';
import { moulds } from '../lib/i18n';

const files = import.meta.glob<Record<string, string>>('./*/*.ts', { import: 'default', eager: true });
const LANGS = ['en', 'es', 'fr'].map((l) => {
  const parts = Object.entries(files).filter(([p]) => p.startsWith(`./${l}/`)), own = parts.filter(([p]) => !p.includes('modelos')).map(([, d]) => d);
  return { l, own, dict: Object.assign({}, ...own) as Record<string, string>, shapes: parts.find(([p]) => p.includes('modelos'))![1] };
});
const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();

describe('línguas', () => {
  const { sure } = phrases();
  it.each(LANGS)('$l tem todas as frases das páginas', ({ dict }) => expect(sure.filter((s) => !dict[s])).toEqual([]));
  it.each(LANGS)('$l tem todos os avisos', ({ dict }) => expect([...Object.values(NOTICE_TEXT), ...Object.values(NOTICE_MANY)].filter((s) => !dict[s] && !/gorjeta|artigo|encomenda|subscreveu/.test(s))).toEqual([]));
  it.each(LANGS)('$l guarda os espaços para nomes e números', ({ dict, shapes }) => expect(Object.entries({ ...dict, ...shapes }).filter(([k, v]) => holes(k) !== holes(v) || k.split('\n').length !== v.split('\n').length)).toEqual([]));
  it.each(LANGS)('$l não repete frases em dois ficheiros', ({ own, dict }) => expect(own.reduce((n, d) => n + Object.keys(d).length, 0)).toBe(Object.keys(dict).length));
  it('as três línguas têm as mesmas frases', () => { for (const { dict, shapes } of LANGS) { expect(Object.keys(dict)).toEqual(Object.keys(LANGS[0]!.dict)); expect(Object.keys(shapes)).toEqual(Object.keys(LANGS[0]!.shapes)); } });
  it('reconhece o que o motor já traz montado', () => {
    const list = moulds(LANGS[0]!.shapes), en = (s: string) => { for (const [re, out] of list) { const g = re.exec(s)?.groups; if (g) return out.replace(/\{(\w+)\}/g, (_, k: string) => g[k]!); } return s; };
    expect(en('Tens mais 15 minutos.')).toBe('You have 15 more minutes.');
    expect(en('ligou as mensagens temporárias (24 h)')).toBe('turned disappearing messages on (24 h)');
    expect(en('nível 2 em Os do Bairro')).toBe('level 2 in Os do Bairro');
    expect(en('@rita já está em uso. Escolhe outro.')).toBe('@rita is already in use. Choose another.');
    expect(en('1 aviso e 3 mensagens por ver.')).toBe('1 notice and 3 messages to see.');
    expect(en('Bons dias')).toBe('Bons dias');
  });
});
