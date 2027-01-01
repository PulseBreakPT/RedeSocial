// Orçamento de JavaScript e CSS (gzip), como o Facebook faz por produto e por página.
// Falha a integração contínua se o arranque ou uma página passarem do limite.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

// O motor da demonstração e as chaves de acesso só existem na versão sem servidor, e à parte.
// Alvos subidos por decisão do dono (Tiago), 2027-01-01, para financiar um design mais rico. Não subir para «passar».
const LIMITS = { arranque: 172, comum: 80, pagina: 34, css: 24, demo: 98 }; // kB
const DEMO = new Set(['core/passkeys.ts', 'src/api/demo.ts']);
const manifest = JSON.parse(readFileSync('dist/.vite/manifest.json', 'utf8'));
const kb = (f) => gzipSync(readFileSync(`dist/${f}`)).length / 1000;

const entry = Object.values(manifest).find((m) => m.isEntry);
const initial = new Set();
(function walk(m) {
  if (initial.has(m.file)) return;
  initial.add(m.file);
  (m.imports ?? []).forEach((k) => walk(manifest[k]));
})(entry);

let failed = false;
const row = (name, size, limit) => {
  const ok = size <= limit;
  failed ||= !ok;
  console.log(`${ok ? 'ok  ' : 'ERRO'} ${name.padEnd(28)} ${size.toFixed(1).padStart(6)} / ${limit} kB`);
};

row('JS de arranque', [...initial].reduce((t, f) => t + kb(f), 0), LIMITS.arranque);
// O CSS que chega com o arranque. O que se descarrega depois, com uma página ou uma função, conta para o limite dela.
const css = new Set(Object.values(manifest).filter((m) => initial.has(m.file)).flatMap((m) => m.css ?? []));
row('CSS de arranque', [...css].reduce((t, f) => t + kb(f), 0), LIMITS.css);
// O que quase todas as páginas usam vem num só ficheiro, a seguir ao arranque: conta uma vez, aqui, e não em cada página.
const shared = Object.values(manifest).filter((m) => m.name === 'comum' && m.file.endsWith('.js')).flatMap((m) => [m.file, ...(m.css ?? [])]);
row('Peças comuns, JS e CSS', shared.reduce((t, f) => t + kb(f), 0), LIMITS.comum); shared.forEach((f) => (f.endsWith('.css') ? css : initial).add(f));
const late = (m, seen = new Set()) => { if (!initial.has(m.file) && !seen.has(m)) { seen.add(m); (m.imports ?? []).forEach((k) => late(manifest[k], seen)); } return seen; };
for (const [key, m] of Object.entries(manifest)) {
  if (m.isDynamicEntry && !initial.has(m.file)) row(key.replace('src/pages/', 'página '), kb(m.file) + [...new Set([...late(m)].flatMap((x) => x.css ?? []))].filter((f) => !css.has(f)).reduce((t, f) => t + kb(f), 0), DEMO.has(key) ? LIMITS.demo : LIMITS.pagina);
}
process.exit(failed ? 1 : 0);
