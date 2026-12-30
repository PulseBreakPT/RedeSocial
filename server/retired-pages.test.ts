// @vitest-environment node
import { afterAll, beforeAll, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { start } from './app';
import { config } from './config';

const dir = mkdtempSync(join(tmpdir(), 'lusorae-retired-'));
const web = join(dir, 'web');
const origin = 'http://fixture.invalid';
let app: Awaited<ReturnType<typeof start>>;
beforeAll(async () => {
  mkdirSync(web);
  writeFileSync(join(web, 'index.html'), 'Moldura sintética');
  writeFileSync(join(web, 'privacidade.html'), 'Privacidade atual');
  writeFileSync(join(web, 'robots.txt'), 'User-agent: *\nDisallow: /api/\n');
  app = await start({ ...config, production: false, port: 0, bindHost: '127.0.0.1', url: origin, extraOrigins: [], trustProxy: false, proxyPrivate: false, trustedProxyIPs: [], publicRootLanding: undefined, dir, web, media: join(dir, 'media'), database: undefined, expectedDatabaseBackend: 'sqlite', mediaInDb: false, backupDir: undefined, backupKey: undefined, admin: undefined, allowFirstAdmin: false, smtp: undefined, from: '', twilio: undefined, google: undefined, apple: undefined, ai: undefined, ice: [], turn: undefined, childSafetyAlerts: false }, { deliver: async () => {}, weather: async () => ({ city: 'sintética', lost: true }) });
});
afterAll(async () => { try { await app?.stop(); } finally { rmSync(dir, { recursive: true, force: true }); } });
const send = (path: string, method = 'GET') => fetch('http://127.0.0.1:' + app.port + path, { method, redirect: 'manual' });
it.each([
    '/editions', '/database/characters', '/legal/privacy',
    '/legal/terms', '/guides/feature-roundup-source-guide', '/vice-city',
    '/legal/copyright', '/wiki/glossary', '/map/location/catalan-key',
    '/wiki/help', '/map/vice-city', '/database/radio',
    '/wiki/special', '/wiki/discover', '/news/leonida-the-state-before-the-map',
    '/news/trailer-2-full-analysis', '/news/tgg-rockstar-north-preview-record', '/news/two-editions-one-source-checklist',
    '/news/thirty-frames-and-a-map-three-times-over', '/guides/vice-city-districts-primer', '/database',
    '/database/world', '/legal/community', '/directory',
    '/wiki/statistics', '/sources', '/screenshots',
    '/news/claims-leaks-and-source-boundaries',
])('devolve 410 sem moldura em %s, inclusive HEAD e query', async path => {
  const page = await send(path + '?origem=teste');
  expect(page.status).toBe(410);
  expect(page.headers.get('x-robots-tag')).toBe('noindex, nofollow');
  expect(page.headers.get('cache-control')).toBe('no-store');
  expect(page.headers.get('location')).toBeNull();
  expect(await page.text()).toBe('Esta página já não está disponível.');
  const head = await send(path, 'HEAD');
  expect(head.status).toBe(410);
  expect(await head.text()).toBe('');
});
it('mantém páginas atuais, propriedades privadas da moldura e robots acessíveis', async () => {
  for (const path of ['/entrar', '/perfil/pessoa-ficticia', '/grupos/editions']) {
    const page = await send(path);
    expect(page.status, path).toBe(200);
    expect(page.headers.get('x-robots-tag')).toBe('noindex');
    expect(await page.text()).toBe('Moldura sintética');
  }
  expect((await send('/')).status).toBe(200);
  expect(await (await send('/privacidade')).text()).toBe('Privacidade atual');
  expect((await send('/robots.txt')).status).toBe(200);
});
it('não aplica um prefixo ou wildcard a caminhos não confirmados, nem muda outros métodos', async () => {
  for (const path of ['/editions/detalhe', '/database/characters-futuro', '/legal/privacy-futuro']) {
    expect((await send(path)).status, path).toBe(200);
  }
  expect((await send('/editions', 'POST')).status).toBe(404);
  expect((await send('/assets/nao-existe.js')).status).toBe(404);
});
