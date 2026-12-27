import { beforeEach, describe, expect, it, vi } from 'vitest';
import { past, savedSearches } from './past';
import { kept, clearPrivateBrowserState } from './privateBrowser';
import { back, HOME_SPOT, SPOT } from './back';
const box = new Map<string,string>(), session = new Map<string,string>();
const store=(m:Map<string,string>)=>({getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,v),removeItem:(k:string)=>void m.delete(k)});
beforeEach(()=>{box.clear();session.clear();vi.stubGlobal('localStorage',store(box));vi.stubGlobal('sessionStorage',store(session));clearPrivateBrowserState();});
describe('pesquisas recentes',()=>{
 it('limpa também a recuperação de posição ao trocar de sessão, sem apagar a retoma já carregada no arranque',()=>{back.to={at:'/',y:80};clearPrivateBrowserState(true);expect(back.to?.y).toBe(80);session.set(SPOT,'legado');session.set(HOME_SPOT,'posição');clearPrivateBrowserState();expect(back.to).toBeUndefined();expect(session.size).toBe(0);});
 it('a última vem primeiro, sem repetir, e só ficam oito',()=>{for(let n=0;n<10;n++)past.add(`procura ${n}`);past.add('procura 5');expect(past.read()).toHaveLength(8);expect(past.read()[0]).toBe('procura 5');expect(past.read().filter(x=>x==='procura 5')).toHaveLength(1);expect(box.size).toBe(0);});
 it('não importa histórico antigo ou estragado nem grava pedidos de ajuda em nenhuma lista',()=>{box.set('largo:pesquisas','{');past.add('ab');past.add('bullying');past.write(['violência doméstica','café em Braga']);savedSearches.add('suicídio');savedSearches.write(['depressão','loja de plantas']);expect(past.read()).toEqual(['café em Braga']);expect(savedSearches.read()).toEqual(['loja de plantas']);expect(box.get('largo:pesquisas')).toBe('{');expect(session.size).toBe(0);});
 it('limpa rascunhos, pesquisas e chaves antigas ao mudar de sessão sem tocar em preferências',()=>{for(const key of ['largo:registo','largo:denuncia','largo:pesquisas','largo:pesquisas-guardadas']){box.set(key,'legado confidencial');session.set(key,'legado confidencial');}box.set('largo:tema','escuro');kept.write('denuncia',{note:'relato sintético'});kept.write('registo',{contact:'teste@example.test'});past.add('café em Braga');savedSearches.add('loja de plantas');clearPrivateBrowserState();expect(kept.read('denuncia')).toEqual({});expect(kept.read('registo')).toEqual({});expect(past.read()).toEqual([]);expect(savedSearches.read()).toEqual([]);expect([...box.entries()]).toEqual([['largo:tema','escuro']]);expect(session.size).toBe(0);});
});
