// Orçamento de JavaScript e CSS (gzip), como o Facebook faz por produto e por página.
// Falha a integração contínua se o arranque ou uma página passarem do limite.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const LIMITS = { arranque: 140, pagina: 30, css: 16 }; // kB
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
const css = new Set(Object.values(manifest).flatMap((m) => m.css ?? []));
row('CSS total', [...css].reduce((t, f) => t + kb(f), 0), LIMITS.css);
for (const [key, m] of Object.entries(manifest)) {
  if (m.isDynamicEntry && !initial.has(m.file)) row(key.replace('src/pages/', 'página '), kb(m.file), LIMITS.pagina);
}
process.exit(failed ? 1 : 0);
