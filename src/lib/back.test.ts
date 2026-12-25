import { afterEach, describe, expect, it, vi } from 'vitest';

const open = async (type: string, kept: object | string) => { vi.resetModules(); sessionStorage.setItem('largo:sitio', typeof kept === 'string' ? kept : JSON.stringify(kept)); vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ type }] as never); return (await import('./back')).back.to; };
afterEach(() => { vi.restoreAllMocks(); sessionStorage.clear(); });
describe('voltar ao mesmo sítio', () => {
  const spot = { at: '/', y: 900, post: 'p1', top: 40 };
  it('ao recarregar, ou ao voltar de outro site, retoma onde se estava', async () => { expect(await open('reload', spot)).toEqual(spot); expect(await open('back_forward', spot)).toEqual(spot); });
  it('quem abre a página de novo começa no topo', async () => { expect(await open('navigate', spot)).toBeUndefined(); });
  it('o sítio de outra página não serve, nem o que estiver estragado', async () => { expect(await open('reload', { ...spot, at: '/amigos' })).toBeUndefined(); expect(await open('reload', '{')).toBeUndefined(); });
});
