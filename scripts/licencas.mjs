// O código de outras pessoas que o Largo usa, com o aviso e o texto de cada licença, lido dos próprios pacotes.
// Corre em cada publicação do site (vite.config.ts e scripts/spa-fallback.mjs): um pacote novo aparece sozinho na página «Licenças».
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const json = (f) => JSON.parse(readFileSync(f, 'utf8'));
/** Os pacotes que `src` e `core` importam chegam ao navegador; os outros só correm no servidor. */
function roots() {
  const out = new Set();
  for (const dir of ['src', 'core']) for (const f of readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
    if (!/\.tsx?$/.test(f) || /\.test\./.test(f)) continue;
    for (const m of readFileSync(`${dir}/${f}`, 'utf8').matchAll(/^(?!import type).*?(?:from|import\()\s*'((?:@[\w.-]+\/)?[a-z][\w.-]*)/gm)) out.add(m[1]);
  }
  return out;
}
/** O mesmo pacote pode estar em duas versões: a mais próxima de quem o pede é a que conta. */
const locate = (all, from, name) => { for (let at = from; ; at = at.slice(0, Math.max(0, at.lastIndexOf('/node_modules/')))) { const k = `${at ? `${at}/` : ''}node_modules/${name}`; if (all[k]) return k; if (!at) return undefined; } };
const MIT = 'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.';
/** Só servem para montar o site, mas deixam um bocadinho seu nos ficheiros que chegam ao navegador. */
const BUILD = ['node_modules/vite', 'node_modules/rolldown'];
const who = (a) => (typeof a === 'string' ? a : a?.name) ?? '';

/** `texts` guarda cada texto uma só vez: quase todos os pacotes repetem o mesmo, só muda o autor. */
export function licences() {
  const all = json('package-lock.json').packages, site = new Set(), walk = (k) => { if (!k || site.has(k)) return; site.add(k); for (const d of Object.keys(all[k].dependencies ?? {})) walk(locate(all, k, d)); };
  for (const r of roots()) walk(locate(all, '', r));
  const texts = [], list = [];
  for (const [path, p] of Object.entries(all)) {
    if (!path || ((p.dev || p.devOptional) && !BUILD.includes(path)) || !existsSync(path)) continue;
    const name = path.replace(/^.*node_modules\//, ''), pack = json(`${path}/package.json`), files = readdirSync(path).filter((f) => /^(licen[cs]e|copying|unlicense|notice)/i.test(f)).sort();
    const raw = files.map((f) => readFileSync(`${path}/${f}`, 'utf8')).join('\n\n').replace(/\r/g, '').split(/^#+ *Licenses of bundled/m)[0].replace(/^#+ */gm, '').trim();
    const own = raw.split('\n').filter((k) => /^\s*(copyright\b|\(c\)|©)/i.test(k) && /\d{4}|©|\(c\)/i.test(k)).map((k) => k.trim());
    // Sem ficheiro no pacote, vale a licença que ele declara e quem o assina.
    const by = raw ? own : [who(pack.author) || `Os autores de ${name}`].map((k) => `Copyright ${k}`), body = raw ? raw.split('\n').filter((k) => !own.includes(k.trim())).join('\n').replace(/\n{3,}/g, '\n\n').trim() : p.license === 'MIT' ? MIT : '';
    const same = body.replace(/\s+/g, ' '); let text = texts.findIndex((k) => k.replace(/\s+/g, ' ') === same); if (text < 0) text = texts.push(body) - 1;
    list.push({ name, version: p.version, licence: p.license ?? pack.license ?? '', by, text, url: `https://www.npmjs.com/package/${name}`, site: site.has(path) || BUILD.includes(path) });
  }
  // Duas versões iguais em tudo menos no número contam como uma linha.
  return { texts, list: list.filter((k, i) => list.findIndex((x) => x.name === k.name && x.version === k.version) === i).sort((a, b) => a.name.localeCompare(b.name, 'pt')) };
}
