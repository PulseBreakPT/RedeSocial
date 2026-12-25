import {expect,it} from 'vitest';import {towardSubmenu} from './menu-aim';
it('protege direção diagonal para submenu, não o movimento de saída',()=>{const box={left:300,top:60,bottom:260},at={x:170,y:100};expect(towardSubmenu(at,{x:235,y:145},box)).toBe(true);expect(towardSubmenu(at,{x:235,y:270},box)).toBe(false);expect(towardSubmenu(at,{x:120,y:100},box)).toBe(false);});
