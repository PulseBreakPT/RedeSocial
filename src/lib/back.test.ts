import { afterEach, describe, expect, it, vi } from 'vitest';

const open = async (type: string, kept: object | string) => { vi.resetModules(); sessionStorage.setItem('largo:sitio', typeof kept === 'string' ? kept : JSON.stringify(kept)); vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ type }] as never); return (await import('./back')).back.to; };
afterEach(() => { vi.restoreAllMocks(); sessionStorage.clear(); });
describe('voltar ao mesmo sítio', () => {
  const spot = { at: '/', y: 900, post: 'p1', top: 40 };
  it('ao recarregar, ou ao voltar de outro site, retoma onde se estava', async () => { expect(await open('reload', spot)).toEqual(spot); expect(await open('back_forward', spot)).toEqual(spot); });
  it('quem abre a página de novo começa no topo', async () => { expect(await open('navigate', spot)).toBeUndefined(); });
  it('o sítio de outra página não serve, nem o que estiver estragado', async () => { expect(await open('reload', { ...spot, at: '/amigos' })).toBeUndefined(); expect(await open('reload', '{')).toBeUndefined(); });
});

describe('retoma privada do Início',()=>{
  const now=1000000;
  afterEach(()=>{vi.unstubAllEnvs();history.replaceState(null,'','/');});
  it('retira registo legado sem ler e não guarda caminho ou ID',async()=>{
    vi.resetModules();vi.stubEnv('VITE_API','1');history.replaceState({key:'abc123'},'','/');
    const {readSpot,keepHomeScroll,SPOT,HOME_SPOT}=await import('./back');
    sessionStorage.setItem(SPOT,JSON.stringify({at:'/pesquisa?q=segredo',post:'p1'}));
    const get=vi.spyOn(Storage.prototype,'getItem');
    vi.spyOn(performance,'getEntriesByType').mockReturnValue([{type:'reload'}] as never);
    expect(readSpot(false,()=>sessionStorage,now)).toBeUndefined();
    expect(get).not.toHaveBeenCalledWith(SPOT);expect(sessionStorage.getItem(SPOT)).toBeNull();
    keepHomeScroll(904,()=>sessionStorage,now);
    expect(JSON.parse(sessionStorage.getItem(HOME_SPOT)!)).toEqual({key:'abc123',y:880,at:now});
    expect(readSpot(false,()=>sessionStorage,now+1000)).toEqual({at:'/abc123',y:880});
    expect(readSpot(false,()=>sessionStorage,now+1000)).toBeUndefined();
    vi.unstubAllEnvs();
  });
  it('não conserva pesquisas, perfis, fragmentos, outra entrada nem posições expiradas',async()=>{
    vi.resetModules();const {readSpot,keepHomeScroll,clearScrollSpot,HOME_SPOT,back}=await import('./back');
    vi.spyOn(performance,'getEntriesByType').mockReturnValue([{type:'reload'}] as never);
    for(const url of ['/pesquisa?q=segredo','/perfil/alguem','/?q=segredo','/#privado']){
      history.replaceState({key:'abc'},'',url);keepHomeScroll(1440,()=>sessionStorage,now);
      expect(sessionStorage.getItem(HOME_SPOT)).toBeNull();
    }
    history.replaceState({key:'abc'},'','/');keepHomeScroll(1440,()=>sessionStorage,now);
    history.replaceState({key:'def'},'','/');expect(readSpot(false,()=>sessionStorage,now)).toBeUndefined();
    keepHomeScroll(1440,()=>sessionStorage,now);expect(readSpot(false,()=>sessionStorage,now+900001)).toBeUndefined();
    keepHomeScroll(1440,()=>sessionStorage,now);back.to={at:'/def',y:1440};clearScrollSpot();expect(back.to).toBeUndefined();expect(sessionStorage.getItem(HOME_SPOT)).toBeNull();
  });
});
