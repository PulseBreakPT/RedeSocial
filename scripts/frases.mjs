// Lista as frases que o site mostra e que têm de existir nas outras línguas: as de t('…') e plural(…), as guardadas em
// constantes e as que vêm do motor (avisos, erros, decisões). Serve o teste e ajuda a traduzir o que falta.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { parseAst } from 'vite';

const walk = (d) => readdirSync(d).flatMap((f) => { const p = `${d}/${f}`; return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(f) && !/\.test\./.test(f) ? [p] : []; });
/** Texto para pessoas: começa por maiúscula ou tem mais do que uma palavra, e não é código nem estilo. */
const human = (s) => /^[«“¿¡(]?\p{Lu}\p{Ll}?/u.test(s) && /\p{Ll}/u.test(s) && !/^[A-Z][a-z]+[A-Z]|^[A-Za-z]+-[A-Za-z]+$|^(Enter|Escape|Tab|Backspace|Home|End|Arrow\w+|Page\w+|Delete|Shift|Control|Europe\/\w+|Cache-Control)$|\$\{|\w+\(\)|;\s*$/.test(s);
/** `sure`: passa mesmo por t() ou plural(). `maybe`: está numa constante e parece texto para pessoas. */
export function phrases() {
  const sure = new Set(), maybe = new Set();
  const take = (a) => { if (!a) return; if (a.type === 'Literal' && typeof a.value === 'string') sure.add(a.value); else if (a.type === 'ConditionalExpression') { take(a.consequent); take(a.alternate); } else if (a.type === 'LogicalExpression') { take(a.left); take(a.right); } };
  for (const f of [...walk('src'), ...walk('core')].filter((p) => !/\/i18n\/|core\/demo\/|core\/store\.ts|\/theme\//.test(p))) {
    const visit = (n) => {
      if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(visit);
      if (n.type === 'ImportDeclaration' || n.type === 'JSXAttribute' && /^(className|d|viewBox|type|data-\w+)$/.test(n.name.name)) return;
      if (n.type === 'CallExpression') { const c = n.callee, name = c.name; if (name === 't') take(n.arguments[0]); if (name === 'plural') { take(n.arguments[1]); take(n.arguments[2]); } if (c.object?.name === 'stylex') return; if (c.property?.name === 'addEventListener') { visit(n.arguments[1]); return; } }
      if (n.type === 'Literal' && typeof n.value === 'string' && human(n.value)) maybe.add(n.value);
      for (const k in n) if (k !== 'type' && k !== 'start' && k !== 'end') visit(n[k]);
    };
    visit(parseAst(readFileSync(f, 'utf8'), { lang: f.endsWith('x') ? 'tsx' : 'ts' }).body);
  }
  const ok = (s) => /\p{L}{2}/u.test(s); return { sure: [...sure].filter(ok), maybe: [...maybe].filter((s) => ok(s) && !sure.has(s)) };
}
if (process.argv[1]?.endsWith('frases.mjs')) { const { sure, maybe } = phrases(); console.log(sure.length, sure.join('').length, maybe.length, maybe.join('').length); }
