import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const files = Object.fromEntries(readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.css')).map((f) => [f, readFileSync(join('src', f), 'utf8')]));
/** Nomes que duas folhas partilham de propósito: a mesma peça, afinada numa página. */
const SHARED = new Set(['h-prova', 'h-visto', 'j-capa', 'r-capa', 'r-clube', 'r-clubes', 'r-novas', 'r-titulo', 'v-painel', 'x-palco']);

// As folhas chegam à medida que se visitam as páginas e nunca saem. Com o mesmo nome em duas, a segunda estraga a primeira, e só em certos caminhos.
it('uma classe não quer dizer duas coisas em folhas diferentes', () => {
  const where = new Map<string, Set<string>>();
  for (const [file, text] of Object.entries(files)) for (const [, head] of text.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{};]+)\{[^{}]*\}/g)) for (const part of head!.split(',')) {
    const name = /^\.([\w-]+)$/.exec(part.trim())?.[1];
    if (name && !SHARED.has(name)) where.set(name, (where.get(name) ?? new Set()).add(file));
  }
  expect(where.size).toBeGreaterThan(200);
  expect([...where].filter(([, set]) => set.size > 1).map(([name, set]) => `${name}: ${[...set].join(', ')}`)).toEqual([]);
});
// Uma chaveta a menos não dá erro a construir: tudo o que vem a seguir fica preso dentro da regra que ficou aberta.
it('todas as folhas fecham as chavetas que abrem', () => {
  const open = Object.entries(files).filter(([, text]) => { const css = text.replace(/\/\*[\s\S]*?\*\/|"[^"]*"|'[^']*'/g, ''); return css.split('{').length !== css.split('}').length; });
  expect(open.map(([file]) => file)).toEqual([]);
});
// Uma regra destas não tem dono: serve a qualquer elemento. Basta entrar ou sair uma peça da página para o navegador refazer os estilos de todos os que lá estão, e a transição que ia começar perde imagens.
it('nenhuma regra obriga a refazer a página inteira', () => {
  const odd: string[] = [];
  for (const [file, text] of Object.entries(files)) for (const [, head] of text.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{};]+)\{/g)) {
    const flat = head!.replace(/\n/g, ' ');
    // Em vez de `html:has(…)`, um atributo posto por `useMark`. Em vez de `> * + *`, `> :where(:not(:first-child))`.
    if (/(^|[\s>+~,])(html|body|:root|\*)?:has\(/.test(flat.trim()) || /(^|[\s>(,])(\*|[a-z][\w-]*|:not\([^)]*\))\s*[+~]\s*(\*|:|span\b|div\b)/.test(flat.trim()) || /:active-view-transition|(^|,)\s*::selection/.test(flat.trim())) odd.push(`${file}: ${flat.trim().slice(0, 120)}`);
  }
  expect(odd).toEqual([]);
});
