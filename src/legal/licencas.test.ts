import { readdirSync, readFileSync } from 'node:fs';
import made from 'virtual:licencas';
import { describe, expect, it } from 'vitest';
import { flow, LETTERS } from './letras';
import { fullNotices, noticesText } from '../../scripts/licencas.mjs';

/** Licenças que deixam usar o código num site sem obrigar a publicar o do Largo. Uma nova tem de ser lida por alguém antes de entrar aqui. */
const KNOWN = ['MIT', 'MIT-0', 'ISC', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', '0BSD', 'Unlicense', 'MPL-2.0'];
describe('licenças', () => {
  it('todo o código que não é nosso tem licença conhecida e texto', () => {
    const direct = Object.keys((JSON.parse(readFileSync('package.json', 'utf8')) as { dependencies: object }).dependencies), names = made.list.map((k) => k.name);
    expect(direct.filter((k) => !names.includes(k))).toEqual([]);
    expect(made.list.filter((k) => !KNOWN.includes(k.licence) || (made.texts[k.text]?.length ?? 0) < 150).map((k) => `${k.name}: ${k.licence}`)).toEqual([]);
    expect(made.list.filter((k) => k.site).map((k) => k.name)).toEqual(expect.arrayContaining(['react', 'react-dom', 'lucide-react']));
  });
  it('publica os avisos originais integrais, mesmo de software incorporado, e explicita os ausentes', () => {
    const rows=fullNotices(), text=noticesText();
    expect(rows.length).toBeGreaterThanOrEqual(made.list.length);
    for(const name of ['vite','rolldown','lucide-react']) {
      const row=rows.find(k=>k.name===name)!;
      expect(row.missing).toBe(false);
      for(const f of row.files) expect(text.includes(readFileSync('node_modules/'+name+'/'+f,'utf8'))).toBe(true);
    }
    expect(rows.find(k=>k.name==='rolldown')?.files).toContain('THIRD-PARTY-LICENSE');
    for(const row of rows.filter(k=>k.missing)) expect(row.content).toContain('Confirmar o aviso original');
  });
  it('todas as letras têm autor, na página e junto dos ficheiros', () => {
    const files = readdirSync('public/fonts').filter((f) => f.endsWith('.woff2')).map((f) => f.replace('.woff2', '')), text = readFileSync('public/fonts/LICENCAS.txt', 'utf8');
    expect(files.sort()).toEqual(LETTERS.map((k) => k.file).sort()); expect(LETTERS.filter((k) => !text.includes(k.by)).map((k) => k.name)).toEqual([]);
  });
  it('juntar as linhas não muda uma palavra e deixa os parágrafos no sítio', () => {
    const all = [...Object.values(made.texts), readFileSync('public/fonts/LICENCAS.txt', 'utf8')];
    for (const k of all) { expect(flow(k).split(/\s+/)).toEqual(k.split(/\s+/)); expect(flow(k).split(/\n\s*\n/).length).toBe(k.split(/\n\s*\n/).length); }
    expect(flow('Permission is hereby granted, free of charge, to any person obtaining a copy\nof this software')).not.toContain('\n');
  });
});
