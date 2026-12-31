import { describe, expect, it } from 'vitest';
import { guessable } from './passwordStrength';

describe('palavras-passe compridas mas óbvias', () => {
  it.each(['lusorae123456789', 'Lusorae-Portugal-2026', 'P@lavraP4sse12345', 'passwordpassword1', 'qwertyuiopasdfghjkl', 'abcdefghijklmnopq', '1q2w3e4r5t6y7u8i', 'abc123abc123abc123', 'Benfica1904!Benfica', 'aaaaaaaaaaaaaaab', '987654321098765432', 'Minha Palavra-Passe 2026'])('recusa %s', (p) => { expect(guessable(p)).toBe(true); });
  it('recusa o nome da conta enfeitado, seja qual for a escrita', () => { for (const p of ['joana.silva2026!!', 'JOANASILVA123456', 'J0ana_S1lva_2027']) expect(guessable(p, 'joana.silva'), p).toBe(true); });
  it.each(['uma frase bem comprida 7', 'segredo-forte-fiavel-ana', 'Palavra de ensaio suficientemente extensa 1', 'Nova palavra passe sintética 654', 'credencial-sintetica-987', 'o gato do porto come sardinhas', 'k7#Vt9!qLm2$xZr4', '8c1f0e7a9b2d4c6e'])('aceita %s', (p) => { expect(guessable(p, 'joana')).toBe(false); });
  it('responde depressa mesmo com o tamanho máximo', () => { const t = performance.now(); guessable('ab1'.repeat(66) + 'zz', 'joana'); expect(performance.now() - t).toBeLessThan(200); });
});
