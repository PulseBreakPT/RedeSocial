// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, it, vi } from 'vitest';
import { start } from './app';
import { config } from './config';

const dir = mkdtempSync(join(tmpdir(), 'rever-')); let app: Awaited<ReturnType<typeof start>> | undefined; afterAll(async () => { await app?.stop(); rmSync(dir, { recursive: true, force: true }); });
it('o que foi publicado antes de haver verificação é visto aos poucos, e o que só está em conversas não', async () => {
  mkdirSync(join(dir, 'web')); writeFileSync(join(dir, 'web', 'index.html'), ''); const seen: string[] = [];
  app = await start({ ...config, port: 0, bindHost: '127.0.0.1', url: 'http://rede.test', dir, media: join(dir, 'media'), web: join(dir, 'web'), limits: false, database: undefined, mediaInDb: false, reviseEvery: 20 }, { nudez: async (m) => { seen.push(m.id); return m.id === 'falha' ? undefined : { nu: m.id === 'ma' ? 90 : 5 }; } });
  const { db } = app, file = (id: string) => db.media.put({ id, owner: 'ana', kind: 'foto', mime: 'image/jpeg', name: '', size: 1, at: 1 }), post = (id: string) => db.posts.put({ id: `p-${id}`, author: 'ana', text: '', media: [{ id, kind: 'foto' }], status: 'publicado', at: 1, audience: 'publico', tagged: [], co: [] } as never);
  for (const id of ['privada', 'boa', 'ma', 'falha']) file(id); for (const id of ['boa', 'ma', 'falha']) post(id);
  await vi.waitFor(() => expect(seen).toHaveLength(3), { timeout: 5000 }); await new Promise((ok) => setTimeout(ok, 120)); expect(seen).toEqual(['boa', 'ma', 'falha']);
  expect(db.posts.get('p-ma')).toMatchObject({ sensitive: true, status: 'publicado' }); expect(db.posts.get('p-boa')!.sensitive).toBeUndefined(); expect(db.reports.all().map((r) => [r.target, r.reason])).toEqual([['p-ma', 'nudez']]);
});
