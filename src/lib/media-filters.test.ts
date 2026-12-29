import { describe, expect, it } from 'vitest';
import { FILTERS, filterCss, joinFilter, splitFilter } from './media-filters';
import * as legacy from './media';

it('os editores existentes continuam a usar exatamente o mesmo módulo de filtros',()=>{
  expect(legacy.FILTERS).toBe(FILTERS);expect(legacy.filterCss).toBe(filterCss);expect(legacy.joinFilter).toBe(joinFilter);expect(legacy.splitFilter).toBe(splitFilter);
});

describe('filtros de apresentação de fotografias e vídeos',()=>{
  it('mantém as opções e a CSS de cada filtro',()=>{
    expect(FILTERS.map(([id])=>id)).toEqual(['','nitido','calor','frio','filme','carvao','sepia','noite','vivo']);
    for(const [id,,css] of FILTERS)expect(filterCss(id)).toBe(css);
    expect(filterCss()).toBe('none');expect(filterCss('desconhecido')).toBe('none');
  });
  it('preserva acertos, nomes desconhecidos e limites dos números recebidos',()=>{
    expect(splitFilter('calor|999,1,inválido')).toEqual(['calor',150,50,100]);
    expect(filterCss('calor|999,1,inválido')).toBe('sepia(.22) saturate(1.25) brightness(1.03) brightness(1.5) contrast(0.5) saturate(1)');
    expect(filterCss('desconhecido|120,90,80')).toBe('brightness(1.2) contrast(0.9) saturate(0.8)');
  });
  it('continua a codificar e ler os ajustes dos editores',()=>{
    expect(joinFilter('frio',100,100,100)).toBe('frio');
    const changed=joinFilter('frio',110,95,120);
    expect(changed).toBe('frio|110,95,120');expect(splitFilter(changed)).toEqual(['frio',110,95,120]);
  });
});
