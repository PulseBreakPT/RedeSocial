import { describe, expect, it } from 'vitest';
import { limpa, nomeFeio, sitePorno } from './pudim';

describe('palavras trocadas', () => {
  it.each([
    ['Que caralho é este?', 'Que pudim é este?'], ['FODA-SE, perdi o comboio', 'PUDIM, perdi o comboio'], ['Puta de vida', 'Pudim de vida'], ['vê p0rno', 'vê pudim'], ['c.a.r.a.l.h.o!', 'pudim!'], ['p u t a s', 'pudins'], ['cóóóna', 'pudim'],
    ['manda nudes, anda', 'manda pudins, anda'], ['Vai tomar no cu, pá', 'Vai tomar no pudim, pá'], ['foda e mais foda', 'pudim e mais pudim'], ['pu\u00adta', 'pudim'], ['😀 caralho 😀', '😀 pudim 😀'], ['filho da puta', 'pudim'], ['que piça', 'que pudim'], ['que pica', 'que pica'], ['levou a pica da vacina', 'levou a pica da vacina'],
  ])('%s', (was, now) => expect(limpa(was)).toBe(now));
  it.each(['Punheta de bacalhau para quatro', 'O Fodé Camará marcou dois golos', 'Vou à Picha, em Pedrógão Grande', 'Falámos de sexo e saúde na escola', 'Rastreio do cancro da mama', 'O puto chegou', 'Um broche de prata', 'O pinto e a galinha', 'Um iconaclasta em Cona­kri', 'Pão cacete', 'Está computado e disputado', 'Comi grelos', 'a e o u', 'Amamentar em público', 'XXX edição', 'https://exemplo.pt/puta/x', '@puta.madre', 'A Gata e o Rato\n\nLinha nova'])('deixa em paz: %s', (k) => expect(limpa(k)).toBe(k));
  it('repetida, não muda mais nada', () => { const k = limpa('que caralho de porno'); expect(limpa(k)).toBe(k); });
  it('conhece os sites de pornografia e não os outros', () => { expect(sitePorno('olha https://pt.pornhub.com/x')).toBe(true); expect(sitePorno('onlyfans.com/alguem')).toBe(true); expect(sitePorno('http://coisa.xxx/')).toBe(true); expect(sitePorno('https://rtp.pt/noticias e sapo.pt')).toBe(false); });
  it('recusa nomes de utilizador feios sem apanhar os bons', () => { for (const k of ['puta', 'rei.do.porno', 'caralho_22']) expect(nomeFeio(k)).toBe(true); for (const k of ['fode.camara', 'computa', 'ana.silva', 'putnik']) expect(nomeFeio(k)).toBe(false); });
});
