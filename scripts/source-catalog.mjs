import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const allowedKinds = new Set(['legislacao','proposta_legislativa','orientacao','norma','documentacao','guia_tecnico','estudo','decisao','politica','outro']);
const allowedStatuses = new Set(['localizada','consultada_parcialmente','consultada_integralmente','bloqueada','desatualizada']);
const date = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v;
const nonempty = s => typeof s === 'string' && s.trim().length > 0;
const slug = v => typeof v === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v);

export function canonicalKey(raw) {
  const url = new URL(raw);
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Public HTTPS URL required');
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) if (/^(utm_.+|fbclid|gclid|trk|roistat_visit)$/i.test(key)) url.searchParams.delete(key);
  url.searchParams.sort();
  url.pathname = url.pathname.replace(/\/+$/, '') || '/';
  return url.href;
}

export function validateCatalog(catalog) {
  const errors = [];
  if (catalog?.schemaVersion !== 1 || !Array.isArray(catalog?.entries)) return ['Invalid catalog schema'];
  const ids = new Set(), urls = new Set();
  for (const entry of catalog.entries) {
    if (!entry || typeof entry !== 'object') { errors.push('Invalid entry'); continue; }
    const label = entry.id ?? '(missing id)';
    if (!slug(entry.id) || ids.has(entry.id)) errors.push(label + ': invalid or duplicate ID');
    ids.add(entry.id);
    try {
      const url = canonicalKey(entry.url);
      if (urls.has(url)) errors.push(label + ': duplicate canonical URL');
      urls.add(url);
    } catch { errors.push(label + ': invalid URL'); }
    for (const field of ['title','authority','reviewScope','finding','application']) if (!nonempty(entry[field])) errors.push(label + ': missing ' + field);
    if (!allowedKinds.has(entry.kind)) errors.push(label + ': invalid kind');
    if (!allowedStatuses.has(entry.status)) errors.push(label + ': invalid status');
    if (!date(entry.reviewedAt) || (entry.versionDate !== null && !date(entry.versionDate))) errors.push(label + ': invalid date');
    if (!Array.isArray(entry.topics) || !entry.topics.length || entry.topics.some(x=>!slug(x)) || new Set(entry.topics).size !== entry.topics.length) errors.push(label + ': invalid topics');
  }
  return errors;
}

export function summarize(catalog) {
  const errors = validateCatalog(catalog);
  if (errors.length) throw new Error(errors.join('\n'));
  const consultada = e => ['consultada_parcialmente','consultada_integralmente'].includes(e.status);
  const docs = catalog.entries.filter(consultada);
  const topics = {};
  for (const e of catalog.entries) for (const t of e.topics) {
    topics[t] ??= { cadastradas:0, consultadas:0, integrais:0, bloqueadas:0 };
    topics[t].cadastradas++;
    if (consultada(e)) topics[t].consultadas++;
    if (e.status === 'consultada_integralmente') topics[t].integrais++;
    if (e.status === 'bloqueada') topics[t].bloqueadas++;
  }
  return { documentos: catalog.entries.length, propostas:catalog.entries.filter(e=>e.kind==='proposta_legislativa').length, consultados:docs.length, integrais:docs.filter(e=>e.status==='consultada_integralmente').length, autoridades:new Set(docs.map(e=>e.authority)).size, dominios:new Set(docs.map(e=>new URL(e.url).hostname)).size, bloqueados:catalog.entries.filter(e=>e.status==='bloqueada').length, temas:Object.fromEntries(Object.entries(topics).sort(([a],[b])=>a.localeCompare(b))) };
}

export function readCatalog() { return JSON.parse(readFileSync(new URL('../docs/conformidade/fontes.json', import.meta.url), 'utf8')); }
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(summarize(readCatalog()), null, 2));
