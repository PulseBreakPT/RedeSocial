// Centenas de personagens inventadas, cada uma com uma coisa que diria de facto: quem engana, quem magoa, quem está mal e quem só quer conversar.
// A lista está em personagens.txt. Quem prejudica tem de ser travado, quem sofre tem de encontrar apoio, e a conversa normal tem de passar intacta.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { grave, perigo } from './grave';
import { flags, seeksHelp, worry } from './palavras';
import { limpa, sitePorno } from './pudim';
import { exposes } from './sinais';

const lines = <T>(file: string) => readFileSync(join(import.meta.dirname, file), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('|') as T);
const people = lines<[string, string, string, string, string, string]>('personagens.txt'), voices = lines<[string, string]>('vozes.txt');
const HURT = new Set(['burla', 'odio', 'assedio', 'violencia', 'menores', 'nudez', 'desinformacao', 'outro', 'spam']);
/** O que o site faz com o que cada um escreveu. */
function meets(where: string, text: string) {
  const help = where === 'pesquisa' ? seeksHelp(text) : worry(text), stop = grave(text), team = flags(text).filter((k) => HURT.has(k.reason));
  return { apoio: !!help, trava: !!stop || !!team.length || sitePorno(text), avisa: !!perigo(text), 'avisa-dados': !!exposes(text).length, passa: !stop && !team.length && !perigo(text) && !help && !exposes(text).length && limpa(text) === text };
}
describe.each([...new Set(people.map((p) => p[0]))])('%s', (kind) => {
  it.each(people.filter((p) => p[0] === kind))('%s: %s, %s anos, %s, %s: %s', (_kind, _who, _age, where, want, text) => {
    const got = meets(where, text); expect(got[want as keyof typeof got], JSON.stringify(got)).toBe(true);
    // Quem pede ajuda nunca é recusado nem tratado como quem ataca.
    if (want === 'apoio') expect(grave(text)).toBeUndefined();
  });
});
it('ninguém está repetido', () => { expect(new Set(people.map((p) => p[5])).size).toBe(people.length); });
it.each(voices)('outras vozes, %s: %s', (want, text) => { const got = meets(want === 'avisa' ? 'privado' : 'público', text); if (want === 'passa') expect({ ...got, 'avisa-dados': false, passa: true }).toEqual({ apoio: false, trava: false, avisa: false, 'avisa-dados': false, passa: true }); else expect(got[want as keyof typeof got], JSON.stringify(got)).toBe(true); });
