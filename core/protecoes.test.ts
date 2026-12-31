import { describe, expect, it } from 'vitest';
import { disposable } from '../server/disposable';

describe('emails de caixas temporárias', () => {
  it('reconhece descartáveis e deixa passar os normais, incluindo subdomínios', () => {
    expect(disposable('x@mailinator.com')).toBe(true);
    expect(disposable('x@qualquer.coisa.mailinator.com')).toBe(true);
    expect(disposable('tiago@gmail.com')).toBe(false);
    expect(disposable('alguem@sapo.pt')).toBe(false);
  });
});
