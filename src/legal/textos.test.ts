import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HELP } from './ajuda';
import { OWNER } from './dono';
import { DOCS } from './textos';

/** As secções das Definições, lidas da própria página. */
const settings = [...readFileSync('src/pages/Settings.tsx', 'utf8').matchAll(/\['([a-z-]+)', t\('[^']+'\), [A-Z]\w+, \(\)/g)].map((m) => `/definicoes/${m[1]}`);
const code = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !/^(legal|i18n)/.test(f)).map((f) => readFileSync(`src/${f}`, 'utf8')).join('\n');

describe('textos legais', () => {
  it('distingue idade interna, beta real, supervisão não verificada e demonstração fictícia', () => {
    const body=JSON.stringify(DOCS.find(d=>d.path==='/privacidade')?.parts.find(p=>p.id==='menores'));
    expect(body).toContain('não equivale a uma idade geral de acesso');
    expect(body).toContain('não ativa supervisões');
    expect(body).toContain('/definicoes/apoio');
    expect(body).toContain('demonstração com dados fictícios');
    expect(JSON.stringify(HELP)).toContain('declaração de idade adulta não chega');
    expect(JSON.stringify(DOCS.find(d=>d.path==='/termos'))).toContain('validação da responsabilidade parental');
    expect(OWNER.host).toContain('Hostinger');
  });

  it('só têm ligações para páginas e secções que existem', () => {
    const open = [...DOCS.map((d) => d.path), '/denunciar', '/ajuda', '/licencas', '/entrar', '/eventos', '/grupos'], bad: string[] = [];
    for (const d of [...DOCS, { ...DOCS[0]!, path: '/ajuda', parts: HELP }]) for (const m of JSON.stringify(d).matchAll(/\]\((\/[^)]*)\)/g)) { const [path, id] = m[1]!.replace(/\?[^#]*/, '').split('#'); const doc = DOCS.find((x) => x.path === path); if (!(open.includes(path!) || settings.includes(path!)) || (id && !(path === '/ajuda' ? HELP.some((g) => g.id === id || g.asks.some((k) => k.id === id)) : doc?.parts.some((p) => p.id === id)))) bad.push(`${d.path}: ${m[1]}`); }
    expect(bad).toEqual([]);
  });
  it('dizem o que falta preencher em vez de o esconder', () => { if (!OWNER.name) expect(JSON.stringify(DOCS.find((d) => d.path === '/aviso-legal'))).toContain('Por preencher'); });
  it('a ajuda não repete endereços e fala de botões que existem', () => {
    const ids = HELP.flatMap((g) => [g.id, ...g.asks.map((k) => k.id)]); expect(new Set(ids).size).toBe(ids.length);
    const lost = [...JSON.stringify(HELP).matchAll(/«([^»]+)»/g)].map((m) => m[1]!).filter((w) => !code.includes(`'${w}'`) && !code.includes(`'${w}…'`)); expect(lost).toEqual([]);
  });
});
