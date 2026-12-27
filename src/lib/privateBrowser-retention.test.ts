import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {cleanup,renderHook} from '@testing-library/react';
import {kept,clearPrivateBrowserState,FORM_DRAFT_TTL} from './privateBrowser';
import {useKeep} from './view';
beforeEach(()=>{vi.useFakeTimers();vi.setSystemTime(new Date('2026-12-27T12:00:00Z'));clearPrivateBrowserState();});
afterEach(()=>{cleanup();clearPrivateBrowserState();vi.useRealTimers();});
describe('rascunhos de formulários sensíveis',()=>{
 it('expiram após 15 minutos sem escrita e nunca entram no armazenamento persistente',()=>{
   kept.write('registo',{contact:'teste@example.test',birth:'2000-01-01'});
   vi.advanceTimersByTime(FORM_DRAFT_TTL-1);expect(kept.read('registo')).not.toEqual({});
   vi.advanceTimersByTime(1);expect(kept.read('registo')).toEqual({});
   expect(localStorage.getItem('largo:registo')).toBeNull();expect(sessionStorage.getItem('largo:registo')).toBeNull();
 });
 it('editar um rascunho prolonga só o seu prazo; ler não renova e não altera o objeto original',()=>{
   kept.write('registo',{name:'Teste'});kept.write('denuncia',{note:'Relato'});
   vi.advanceTimersByTime(10*60_000);const snapshot=kept.read<{name:string}>('registo');snapshot.name='Não deve alterar';
   expect(kept.read('registo')).toEqual({name:'Teste'});kept.write('registo',{name:'Atual'});
   vi.advanceTimersByTime(5*60_000);expect(kept.read('denuncia')).toEqual({});expect(kept.read('registo')).toEqual({name:'Atual'});
   vi.advanceTimersByTime(10*60_000);expect(kept.read('registo')).toEqual({});
 });
 it('descartar, limpar sessão ou gravar objeto vazio não reintroduz rascunho',()=>{
   kept.write('registo',{name:'Teste'});kept.drop('registo');expect(kept.read('registo')).toEqual({});
   kept.write('denuncia',{note:'Relato'});kept.write('denuncia',{note:'',reason:undefined});expect(kept.read('denuncia')).toEqual({});
   kept.write('registo',{name:'Teste'});clearPrivateBrowserState();expect(kept.read('registo')).toEqual({});
 });
 it('formulários inativos não voltam a guardar dados depois de limpar o rascunho',()=>{
   const r=renderHook(({enabled,name})=>useKeep('registo',{name},enabled),{initialProps:{enabled:true,name:'Teste'}});
   expect(kept.read('registo')).toEqual({name:'Teste'});kept.drop('registo');
   r.rerender({enabled:false,name:'Outro'});expect(kept.read('registo')).toEqual({});
   r.rerender({enabled:true,name:'Novo'});expect(kept.read('registo')).toEqual({name:'Novo'});
 });
});
