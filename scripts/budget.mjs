// Orçamento de JavaScript e CSS (gzip), como o Facebook faz por produto e por página.
// Falha a integração contínua se o arranque ou uma página passarem do limite.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

// O motor da demonstração e as chaves de acesso só existem na versão sem servidor, e à parte.
const LIMITS = { arranque: 155, pagina: 30, css: 16, demo: 90 }; // kB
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
const css = new Set(Object.values(manifest).flatMap((m) => m.css ?? []));
row('CSS total', [...css].reduce((t, f) => t + kb(f), 0), LIMITS.css);
for (const [key, m] of Object.entries(manifest)) {
  if (m.isDynamicEntry && !initial.has(m.file)) row(key.replace('src/pages/', 'página '), kb(m.file), DEMO.has(key) ? LIMITS.demo : LIMITS.pagina);
}
process.exit(failed ? 1 : 0);
