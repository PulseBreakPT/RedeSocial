import { describe, expect, it } from 'vitest';
import { rever } from './rever';
const r = (s: string, tom?: Parameters<typeof rever>[1]) => rever(s, tom).text;
describe('rever o texto', () => {
  it.each([
    ['nao sei se tambem vou', 'Não sei se também vou'], ['Amanha ha reuniao as nove', 'Amanhã há reunião as nove'], ['A situaçao é dificil mas possivel', 'A situação é difícil mas possível'],
    ['Olá , tudo bem ?', 'Olá, tudo bem?'], ['Sim,claro. até logo', 'Sim, claro. Até logo'], ['Fui a a praia com com a Ana', 'Fui a a praia com a Ana'], ['Ás vezes vou á praia', 'Às vezes vou à praia'],
    ['Concerteza! vamos', 'Com certeza! Vamos'], ['NAO quero', 'NÃO quero'], ['Houveram festas', 'Houve festas'],
  ])('%s', (a, b) => expect(r(a)).toBe(b));
  it('não mexe no que depende da frase, nem em ligações, menções e etiquetas', () => {
    for (const s of ['Esta casa é dos meus pais e está ali', 'Vê em https://x.pt/nao,sei e www.nao.pt', 'Olá @nao.sei, #nao_sei', 'Escreve a nao@sei.pt', 'Não sei... talvez vá', 'Ha ha ha, que bom', 'Um coração 🧡 :) 3,5 km', 'O Sr. silva, etc. e tal', 'Comprá-la, fá-lo-ia', 'Linha um\n\nLinha dois']) expect(r(s)).toBe(s);
  });
  it('diz o que mudou e deixa recusar só uma emenda', () => {
    const a = rever('Nao sei, nao vou ja'); expect(a.changes.map((c) => [c.from, c.to])).toEqual([['Nao', 'Não'], ['ja', 'já']]); expect(rever('Nao sei, nao vou ja', 'igual', new Set([a.changes[0]!.id])).text).toBe('Nao sei, nao vou já');
    expect(rever('Está tudo certo.').changes).toEqual([]);
  });
  it('três maneiras de dizer o mesmo', () => {
    expect(r('tb n sei pq q n vens hj', 'cuidado')).toBe('Também não sei porque que não vens hoje'); expect(r('Moro no n.º 3', 'cuidado')).toBe('Moro no n.º 3');
    expect(r('NÃO ACREDITO NISTO!!!! PORQUÊ???', 'calmo')).toBe('Não acredito nisto! Porquê?'); expect(r('Nãoooo, que bommm 😂😂😂😂', 'calmo')).toBe('Não, que bom 😂'); expect(r('A RTP e a PSP', 'calmo')).toBe('A RTP e a PSP');
    expect(r('Basicamente, na verdade vou sair com o objetivo de descansar', 'curto')).toBe('Vou sair para descansar');
  });
  it('rever duas vezes dá o mesmo', () => { for (const tom of ['igual', 'cuidado', 'calmo', 'curto'] as const) { const s = r('nao sei ,tb NAO QUERO SABER!!! basicamente é facil', tom); expect(r(s, tom)).toBe(s); } });
});
