import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { createVault } from '../../core/auth';
import { createDb } from '../../core/store';

it('o registo de tratamento diz onde está cada tabela, sem faltar nem sobrar nenhuma', () => {
  const text = readFileSync('docs/dados/registo-de-tratamento.md', 'utf8').split('## Onde está cada coisa')[1]!, said = [...text.matchAll(/^\| \d+\. .*\| (.+) \|$/gm)].flatMap((m) => [...m[1]!.matchAll(/`(\w+)`/g)].map((k) => k[1]!));
  expect(said.sort()).toEqual([...Object.keys(createDb()), ...Object.keys(createVault())].sort());
});
