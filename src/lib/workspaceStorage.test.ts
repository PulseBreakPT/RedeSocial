import {afterEach,expect,it,vi} from 'vitest';
import {IDBFactory} from 'fake-indexeddb';
import {openIdbFor} from './idb';
afterEach(()=>vi.unstubAllGlobals());
import {workspaceStorage,workspaceKey} from './workspaceStorage';
it('review storage never reads/erases normal keys, nor imports them through key enumeration',()=>{
 const native=localStorage;native.clear();native.setItem('largo:rascunhos','PUBLIC fixture');native.setItem('largo:historia:account','PUBLIC story');
 const review=workspaceStorage(native,true);expect(review.getItem('largo:rascunhos')).toBeNull();expect(review.length).toBe(0);
 review.setItem('largo:rascunhos','REVIEW fixture');review.setItem('largo:historia:account','REVIEW story');expect(review.length).toBe(2);expect([review.key(0),review.key(1)]).toEqual(['largo:rascunhos','largo:historia:account']);
 expect(native.getItem('largo:rascunhos')).toBe('PUBLIC fixture');
 expect(native.getItem(workspaceKey('largo:rascunhos',true))).toBe('REVIEW fixture');
 review.removeItem('largo:rascunhos');review.clear();expect(review.length).toBe(0);expect(native.getItem('largo:rascunhos')).toBe('PUBLIC fixture');expect(native.getItem('largo:historia:account')).toBe('PUBLIC story');
 expect(workspaceStorage(native,false)).toBe(native);expect(workspaceKey('anything',false)).toBe('anything');native.clear();
});

it('cofre e limpeza IndexedDB da revisão não alteram base normal do mesmo navegador',async()=>{
 vi.stubGlobal('indexedDB',new IDBFactory());
 const normal=await openIdbFor('fixture-cofre',['chaves'],1,false),review=await openIdbFor('fixture-cofre',['chaves'],1,true);
 await normal.write('chaves',[['fixture','PUBLIC fixture']]);expect(await review.get('chaves','fixture')).toBeUndefined();
 await review.write('chaves',[['fixture','REVIEW fixture']]);expect(await normal.get('chaves','fixture')).toBe('PUBLIC fixture');
 await review.clear('chaves');expect(await review.get('chaves','fixture')).toBeUndefined();expect(await normal.get('chaves','fixture')).toBe('PUBLIC fixture');
});
