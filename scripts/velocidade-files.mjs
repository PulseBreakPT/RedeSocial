// CI-only immutable build inventory. Request paths select entries; they never build disk paths.
import { constants, closeSync, fstatSync, lstatSync, openSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { join } from 'node:path';

export const FIXTURE_HOST = '127.0.0.1';
export function fixtureFiles(dist, base) {
  if (!lstatSync(dist).isDirectory() || !base.startsWith('/') || !base.endsWith('/')) throw Error('Invalid speed fixture.');
  const root = realpathSync(dist), files = new Map();
  const walk = (dir, route) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = join(dir, entry.name), name = route + entry.name;
      if (entry.isDirectory()) walk(file, name + '/');
      else if (entry.isFile()) files.set(name, { name, read() {
        // Inventory assumes the disposable build has no concurrent writer. Fail if a known file is replaced with a link.
        if (realpathSync(file) !== file) throw Error('Speed fixture file changed.');
        const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW);
        try { if (!fstatSync(fd).isFile()) throw Error('Speed fixture file changed.'); return readFileSync(fd); }
        finally { closeSync(fd); }
      } });
    }
  };
  walk(root, '/');
  const index = files.get('/index.html');
  if (!index) throw Error('Missing speed fixture index.');
  return target => {
    if (typeof target !== 'string') return { status: 400 };
    let path;
    try { path = decodeURIComponent(target.split('?')[0]); }
    catch { return { status: 400 }; }
    if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\') || path.includes('\0') || path.split('/').some(part => part === '.' || part === '..')) return { status: 400 };
    if (path.startsWith(base)) path = '/' + path.slice(base.length);
    if (path.endsWith('/sw.js')) return { status: 404 };
    return { status: 200, file: files.get(path) ?? index };
  };
}
