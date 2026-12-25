import { describe, expect, it } from 'vitest';
import { ADMIN_GROUPS, ADMIN_SECTIONS, adminHref, searchAdminSections } from './sections';
describe('Navegação da administração', () => {
  it('tem um identificador por área, grupos não vazios e permissões explícitas', () => {
    expect(new Set(ADMIN_SECTIONS.map(s => s.id)).size).toBe(ADMIN_SECTIONS.length);
    expect(ADMIN_SECTIONS.length).toBe(39);
    expect(ADMIN_GROUPS.every(g => g.items.length > 0)).toBe(true);
    expect(ADMIN_SECTIONS.every(s => s.permission && s.description)).toBe(true);
  });
  it('pesquisa sem acentos e gera endereços estáveis', () => {
    expect(searchAdminSections(ADMIN_SECTIONS, 'denuncias').some(s => s.id === 'denuncias')).toBe(true);
    expect(searchAdminSections(ADMIN_SECTIONS, 'protecao menores').map(s => s.id)).toEqual(['menores']);
    expect(adminHref('inicio')).toBe('/administracao');
    expect(adminHref('tarefas')).toBe('/administracao?ver=tarefas');
  });
});
