// Orçamento de JavaScript e CSS (gzip), como o Facebook faz por produto e por página.
// Falha a integração contínua se o arranque ou uma página passarem do limite.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

// O motor da demonstração e as chaves de acesso só existem na versão sem servidor, e à parte.
const LIMITS = { arranque: 158, pagina: 30, css: 20, demo: 90 }; // kB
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
const css = new Set(entry.css ?? []);
row('CSS de arranque', [...css].reduce((t, f) => t + kb(f), 0), LIMITS.css);
const late = (m, seen = new Set()) => { if (!initial.has(m.file) && !seen.has(m)) { seen.add(m); (m.imports ?? []).forEach((k) => late(manifest[k], seen)); } return seen; };
for (const [key, m] of Object.entries(manifest)) {
  if (m.isDynamicEntry && !initial.has(m.file)) row(key.replace('src/pages/', 'página '), kb(m.file) + [...new Set([...late(m)].flatMap((x) => x.css ?? []))].filter((f) => !css.has(f)).reduce((t, f) => t + kb(f), 0), DEMO.has(key) ? LIMITS.demo : LIMITS.pagina);
}
process.exit(failed ? 1 : 0);
