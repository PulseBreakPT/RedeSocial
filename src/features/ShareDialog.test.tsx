import { beforeEach, expect, it, vi } from 'vitest';
import type { Post } from '../../core/types';
const mocks=vi.hoisted(()=>({beforeShare:vi.fn<()=>Promise<boolean>>(),show:vi.fn(),toast:vi.fn(),panel:vi.fn(),load:vi.fn()}));
vi.mock('./PostCard',()=>({beforeShare:mocks.beforeShare,linkOf:()=>'/p/synthetic'}));
vi.mock('../ui/modal',()=>({show:mocks.show}));
vi.mock('../ui/toast',()=>({toast:mocks.toast}));
vi.mock('./SharePanel',()=>{mocks.load();return {Share:mocks.panel};});
import {openShare,openShareLink} from './ShareDialog';
const post={id:'synthetic'} as Post;
beforeEach(()=>{mocks.beforeShare.mockReset();mocks.show.mockClear();mocks.toast.mockClear();});
it('mantém a confirmação antes de carregar ou abrir o painel',async()=>{
  mocks.beforeShare.mockResolvedValue(false);
  await openShare(post);
  expect(mocks.beforeShare).toHaveBeenCalledWith(post);
  expect(mocks.load).not.toHaveBeenCalled();expect(mocks.show).not.toHaveBeenCalled();
});
it('abre o painel só depois da confirmação com a publicação correta',async()=>{
  mocks.beforeShare.mockResolvedValue(true);await openShare(post);
  expect(mocks.load).toHaveBeenCalledOnce();
  const close=vi.fn(),render=mocks.show.mock.calls[0]![0];
  expect(render(close).props).toMatchObject({url:'/p/synthetic',post:'synthetic',onClose:close});
});
it('só o autor vê «Ver sem conta», mesmo que outra pessoa tenha reagido',async()=>{
  mocks.beforeShare.mockResolvedValue(true);const base={id:'synthetic',audience:'publico',status:'publicado'},door=async(p:object)=>{mocks.show.mockClear();await openShare({...base,...p} as Post);return mocks.show.mock.calls[0]![0](vi.fn()).props.door;};
  expect(await door({author:{friendship:'eu'}})).toEqual({post:'synthetic'});
  expect(await door({author:{friendship:'amigo'},mine:'gosto'})).toBeUndefined();
  expect(await door({author:{friendship:'eu'},audience:'amigos'})).toBeUndefined();expect(await door({author:{friendship:'eu'},group:{id:'g'}})).toBeUndefined();
});
it('mantém a partilha de ligações sem pedir confirmação de publicação',async()=>{
  openShareLink('/grupo/synthetic','Grupo sintético');
  await vi.waitFor(()=>expect(mocks.show).toHaveBeenCalledOnce());
  expect(mocks.beforeShare).not.toHaveBeenCalled();
  expect(mocks.show.mock.calls[0]![0](vi.fn()).props).toMatchObject({url:'/grupo/synthetic',title:'Grupo sintético'});
});
it('mostra erro recuperável se o módulo sob pedido não carregar',async()=>{
  vi.resetModules();
  vi.doMock('./SharePanel',()=>{throw new Error('falha sintética de carregamento');});
  try {
    const {openShare}=await import('./ShareDialog');mocks.beforeShare.mockResolvedValue(true);
    await openShare(post);
    expect(mocks.show).not.toHaveBeenCalled();expect(mocks.toast).toHaveBeenCalledWith('Não deu para abrir. Vê se tens rede e tenta outra vez.');
  }finally{vi.doUnmock('./SharePanel');}
});
