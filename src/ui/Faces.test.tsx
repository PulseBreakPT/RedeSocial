// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Faces } from './Faces';

const crowd = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Pessoa ${i}`, tone: 0 }));
const look = (n: number, of?: number) => { const html = renderToStaticMarkup(<Faces who={crowd(n)} {...(of !== undefined && { of })} />); return { faces: html.split('data-cara').length - 1, rest: /data-resto[^>]*>([^<]+(?:<!-- -->)?[^<]*)</.exec(html)?.[1]?.replace('<!-- -->', '') }; };

describe('caras juntas', () => {
  it('mostra até quatro e diz quantas faltam', () => { expect(look(3)).toEqual({ faces: 3, rest: undefined }); expect(look(4)).toEqual({ faces: 4, rest: undefined }); expect(look(7)).toEqual({ faces: 4, rest: '+3' }); });
  it('conta com o total quando a lista vem cortada', () => { expect(look(4, 12)).toEqual({ faces: 4, rest: '+8' }); expect(look(2, 12).rest).toBeUndefined(); });
});
