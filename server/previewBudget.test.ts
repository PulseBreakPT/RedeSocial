import {describe,expect,it} from 'vitest';
import {boundedPreview} from './previewBudget';
import type {LinkCard} from '../core/types';
const card=(url:string):LinkCard=>({url,title:'Título sintético',site:'teste.example'});
describe('orçamento de pré-visualizações externas',()=>{
 it('limita pedidos simultâneos, sem fila, e partilha o mesmo destino em curso',async()=>{
  let launched=0;const finish:Array<()=>void>=[];
  const preview=boundedPreview(link=>new Promise<LinkCard>(resolve=>{launched++;finish.push(()=>resolve(card(link)));}),Date.now,2);
  const a=preview('https://a.example/'),duplicate=preview('https://a.example/'),b=preview('https://b.example/');
  expect(a).toBe(duplicate);
  expect(await preview('https://c.example/')).toBeUndefined();expect(launched).toBe(2);
  finish.forEach(f=>f());await Promise.all([a,b]);
  const c=preview('https://c.example/');await Promise.resolve();expect(launched).toBe(3);finish.at(-1)!();expect(await c).toEqual(card('https://c.example/'));
 });
 it('limita chaves e cache, expira falhas e resultados e recupera após rejeição',async()=>{
  let t=0,n=0;const p=boundedPreview(async link=>{n++;if(link.includes('falha'))throw Error('rede');return card(link);},()=>t,1,1);
  expect(await p('https://falha.example')).toBeUndefined();expect(await p('https://falha.example')).toBeUndefined();expect(n).toBe(1);
  t=60_001;expect(await p('https://falha.example')).toBeUndefined();expect(n).toBe(2);
  expect(await p('https://ok.example')).toEqual(card('https://ok.example'));expect(await p('https://ok.example')).toEqual(card('https://ok.example'));expect(n).toBe(3);
  t+=600_001;await p('https://ok.example');expect(n).toBe(4);
  await p('https://outro.example');await p('https://ok.example');expect(n).toBe(6);
  expect(await p('https://exemplo.net/'+ 'x'.repeat(2048))).toBeUndefined();expect(n).toBe(6);
 });
});
