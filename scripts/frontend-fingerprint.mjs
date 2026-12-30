// Normal browser asset filename fingerprint. No network, secrets or backend provenance.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, lstatSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
const legalVersion = /^\d{4}-\d{2}-\d{2}\.[a-f0-9]{16}-/;
const assetName = /^[A-Za-z0-9_.-]+\.[A-Za-z0-9]+$/;
export function fingerprintFrontend(dist) {
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  if (!html.includes('src="/arranque.js"') || existsSync(join(dist, 'informacao-publica'))) throw Error('Expected normal server browser build.');
  const inventory = JSON.parse(readFileSync(join(dist, 'ficheiros.json'), 'utf8'));
  if (!Array.isArray(inventory) || !inventory.every(x => typeof x === 'string') || new Set(inventory).size !== inventory.length) throw Error('Invalid public asset inventory.');
  const names = inventory.filter(x => x.startsWith('assets/')).sort();
  if (!names.length || !names.every(x => assetName.test(x.slice(7)) && !x.includes('..') && !legalVersion.test(x.slice(7)))) throw Error('Invalid public asset filenames.');
  const actual = readdirSync(join(dist, 'assets')).filter(n => !legalVersion.test(n)).map(n => {
    if (!assetName.test(n) || n.includes('..') || !lstatSync(join(dist, 'assets', n)).isFile()) throw Error('Unexpected public build asset.');
    return 'assets/' + n;
  }).sort();
  if (actual.length !== names.length || actual.some((n, i) => n !== names[i])) throw Error('Public asset inventory differs from build.');
  return { schema: 1, scope: 'normal-browser-asset-filenames', count: names.length, sha256: createHash('sha256').update(names.join('\n') + '\n').digest('hex') };
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) console.log('Frontend fingerprint: ' + JSON.stringify(fingerprintFrontend('dist')));
