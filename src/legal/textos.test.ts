import { describe, expect, it } from 'vitest';
import { OWNER } from './dono';
import { DOCS } from './textos';

describe('textos legais', () => {
  it('só têm ligações para páginas e secções que existem', () => {
    const open = [...DOCS.map((d) => d.path), '/denunciar'], bad: string[] = [];
    for (const d of DOCS) for (const m of JSON.stringify(d).matchAll(/\]\((\/[^)]*)\)/g)) { const [path, id] = m[1]!.split('#'); const doc = DOCS.find((x) => x.path === path); if (!(open.includes(path!) || path!.startsWith('/definicoes')) || (id && !doc?.parts.some((p) => p.id === id))) bad.push(`${d.path}: ${m[1]}`); }
    expect(bad).toEqual([]);
  });
  it('dizem o que falta preencher em vez de o esconder', () => { if (!OWNER.name) expect(JSON.stringify(DOCS.find((d) => d.path === '/aviso-legal'))).toContain('Por preencher'); });
});
