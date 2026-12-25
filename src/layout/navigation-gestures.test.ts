import { describe,expect,it } from 'vitest';
import { adjacentPrimary, backSurface, primaryIndex, searchText, swipeDirection } from './navigation-gestures';
describe('navegação do Largo',()=>{
 it('separa a intenção horizontal de scroll vertical, toque, gesto curto e gesto demorado',()=>{
  const p={x:20,y:80};expect(swipeDirection(p,{x:110,y:88},300)).toBe(1);expect(swipeDirection(p,{x:-70,y:88},300)).toBe(-1);expect(swipeDirection(p,{x:100,y:160},300)).toBe(0);expect(swipeDirection(p,{x:25,y:80},100)).toBe(0);expect(swipeDirection(p,{x:110,y:88},800)).toBe(0);
 });
 it('mantém a ordem familiar, não circula e reconhece conversas',()=>{expect(primaryIndex('/mensagens/t')).toBe(2);expect(primaryIndex('/perfil/ana')).toBe(-1);expect(adjacentPrimary('/',-1)).toBe('/videos');expect(adjacentPrimary('/videos',-1)).toBe('/mensagens');expect(adjacentPrimary('/mensagens',-1)).toBeUndefined();expect(adjacentPrimary('/',1)).toBeUndefined();});
 it('normaliza espaços sem inventar alterações a nomes, sinais e acentos',()=>{expect(searchText('  João   #Faro  ')).toBe('João #Faro');expect(searchText('x'.repeat(100))).toHaveLength(80);});
 it('gesto de voltar não captura controlos, media ou regiões protegidas',()=>{const main=document.createElement('main');main.innerHTML='<section><p>Texto</p><button>Editar</button><input><img><div data-sem-gesto>arrastar</div></section>';expect(backSurface(main.querySelector('p')!,main)).toBe(true);for(const q of ['button','input','img','[data-sem-gesto]'])expect(backSurface(main.querySelector(q)!,main)).toBe(false);});
});
