import { afterEach, expect, it, vi } from 'vitest';
import type { InfiniteData } from '@tanstack/react-query';
import type { Page, Post } from '../../core/types';
import { pages, queryClient } from './queries';
import { addToFeed } from './feedInsertion';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('./backend', async actual => ({ ...await actual<typeof import('./backend')>(), rpc }));
type Data = InfiniteData<Page<Post>, string | undefined>;
const post=(id:string)=>({id,text:'Publicação sintética '+id,status:'publicado'} as Post);
const key=(scope:string,fresh=false)=>pages('getFeed',{scope,...(fresh&&{fresh:true})}).queryKey;
const seed=(k:ReturnType<typeof key>,ids=['a','b'])=>queryClient.setQueryData<Data>(k,{pages:[{items:[post(ids[0]!)],next:'next'},{items:[post(ids[1]!)]}],pageParams:[undefined,'next']});
const ids=(k:ReturnType<typeof key>)=>queryClient.getQueryData<Data>(k)?.pages.map(p=>p.items.map(i=>i.id));
afterEach(()=>{queryClient.clear();rpc.mockReset();});
it('insere publicação própria confirmada só nos feeds cuja pertença é conhecida',()=>{
 const accepted=['paraTi','recente','amigos'].map(s=>key(s));
 const filtered=[key('paraTi',true),key('recente',true),key('amigos',true),key('favoritos'),key('grupos'),key('lista:sintetica'),key('perto:Faro')];
 [...accepted,...filtered].forEach(k=>seed(k));
 addToFeed(post('nova'));
 accepted.forEach(k=>expect(ids(k)).toEqual([['nova','a'],['b']]));
 filtered.forEach(k=>expect(ids(k)).toEqual([['a'],['b']]));
 for(const k of filtered) expect(queryClient.getQueryState(k)?.isInvalidated).toBe(true);
 expect(rpc).not.toHaveBeenCalled();
});
it('insere a publicação de uma comunidade só nas novidades das comunidades',()=>{
 const inside=key('grupos'),outside=[key('grupos',true),key('paraTi'),key('recente'),key('amigos'),key('favoritos')];
 [inside,...outside].forEach(k=>seed(k));
 addToFeed({...post('nova'),group:{id:'g',name:'Comunidade fictícia'}} as Post);
 expect(ids(inside)).toEqual([['nova','a'],['b']]);
 outside.forEach(k=>{expect(ids(k)).toEqual([['a'],['b']]);expect(queryClient.getQueryState(k)?.isInvalidated).toBe(true);});
 expect(rpc).not.toHaveBeenCalled();
});
it('não duplica nem desloca publicação já presente noutra página, conservando cursor e ordem',()=>{
 const k=key('recente');seed(k,['a','nova']); const before=queryClient.getQueryData(k);
 addToFeed(post('nova'));
 expect(queryClient.getQueryData(k)).toBe(before);
 expect(ids(k)).toEqual([['a'],['nova']]);
 expect(rpc).not.toHaveBeenCalled();
});
