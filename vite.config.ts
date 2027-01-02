import react from '@vitejs/plugin-react';
import stylex from '@stylexjs/unplugin';
import { transform } from 'esbuild';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { licences } from './scripts/licencas.mjs';
import { REVIEW_BASE } from './core/reviewPrefix.ts';

// Em GitHub Pages o site vive em /RedeSocial/; localmente vive em /.
const base = process.env.BASE_PATH ? `${process.env.BASE_PATH.replace(/\/+$/, '')}/` : '/';
const reviewPrefixBuild=process.env.LUSORAE_REVIEW_PREFIX_BUILD==='1';
if(reviewPrefixBuild&&(process.env.VITE_API!=='1'||base!==REVIEW_BASE))throw Error('Build review prefixado exige API real e base reservada.');

/** Cantos contínuos: a curva começa mais cedo e não se nota onde acaba a reta. Só nas peças de 12, 16 e 24; círculos e pílulas ficam como estão. */
const smooth = (css: string) => css.replace(/border-radius:((?:(?:12|16|24)px|0)(?: (?:12px|16px|24px|0))*)(?=[;}])/g, (all, v: string) => (v === '0' ? all : `${all};corner-shape:superellipse(1.4)`));

/** O StyleX junta as regras depois de o Vite minificar o CSS: aqui passa-se outra vez, já com tudo dentro. */
const cssMin: Plugin = {
  name: 'largo:css', apply: 'build',
  generateBundle: { order: 'post', async handler(_, bundle) { for (const f of Object.values(bundle)) if (f.type === 'asset' && f.fileName.endsWith('.css')) f.source = smooth((await transform(String(f.source), { loader: 'css', minify: true })).code); } },
};

/** A página «Licenças» lê daqui: a lista faz-se de novo em cada publicação, a partir dos pacotes instalados. */
const credits: Plugin = { name: 'largo:licencas', resolveId: (id) => (id === 'virtual:licencas' ? `\0${id}` : undefined), load: (id) => (id === '\0virtual:licencas' ? `export default JSON.parse(${JSON.stringify(JSON.stringify(licences()))})` : undefined) };
/** A folha de estilos vai a seguir à moldura do index.html: no topo da página, a moldura esperava por ela para aparecer. */
const paintFirst: Plugin = { name: 'largo:pinta', apply: 'build', enforce: 'post', transformIndexHtml: { order: 'post', handler: (html) => { let css = ''; const rest = html.replace(/\s*<link rel="stylesheet"[^>]*>/g, (k) => { css += k; return ''; }); return rest.replace('<noscript>', () => `${css.trim()}\n    <noscript>`); } } };
/** O motor, a sessão e as peças comuns pedem-se logo com o HTML. Sem isto só se descobriam depois de o arranque correr, uns atrás dos outros. */
const early: Plugin = {
  name: 'largo:cedo', apply: 'build',
  transformIndexHtml: { order: 'post', handler(html, { bundle }) {
    const all = Object.values(bundle ?? {}).filter((k) => k.type === 'chunk'), want = new Set<string>(), add = (f: string) => { const k = all.find((x) => x.fileName === f); if (!k || want.has(f)) return; want.add(f); k.imports.forEach(add); };
    for (const k of all) if (k.name === 'comum' || k.facadeModuleId?.endsWith(process.env.VITE_API ? '/src/api/remote.ts' : '/src/api/demo.ts')) add(k.fileName);
    const css = all.filter((k) => k.name === 'comum').flatMap((k) => [...(k.viteMetadata?.importedCss ?? [])]);
    // O Início e a entrada são onde quase todos chegam: o arranque.js pede o que lhes falta, conforme haja sessão ou não.
    const list = (page: string) => { const seen = new Set<string>(), go = (f: string) => { const k = all.find((x) => x.fileName === f); if (!k || seen.has(f) || want.has(f) || html.includes(f)) return; seen.add(f); k.viteMetadata?.importedCss.forEach((x) => seen.add(x)); k.imports.forEach(go); }; const at = all.find((k) => k.facadeModuleId?.endsWith(`/src/pages/${page}.tsx`)); if (at) go(at.fileName); return [...seen].join(' '); };
    // Mesmo antes do arranque.js, que as lê. No topo empurravam o charset para fora dos primeiros 1024 bytes, onde tem de estar.
    const extra = [['inicio', list('Home')], ['entrada', list('Entry')]].map(([k, v]) => `<meta name="largo-${k}" content="${v}">`).join('\n    ');
    return { html: html.replace(/<script src="[^"]*arranque\.js"/, (k) => `${extra}\n    ${k}`), tags: [...[...want].filter((f) => !html.includes(f)).map((f) => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: base + f }, injectTo: 'head' as const })), ...css.map((f) => ({ tag: 'link', attrs: { rel: 'preload', as: 'style', crossorigin: true, href: base + f }, injectTo: 'head' as const }))] };
  } },
};

/** A demonstração não envia emails: mostra só o código no ecrã. Os textos completos vão só para o servidor. */
const semCorreio: Plugin = { name: 'largo:sem-correio', apply: 'build', enforce: 'pre', load: (id) => (!process.env.VITE_API && id.endsWith('/core/emailTemplates.ts') ? `const nada = () => ({ subject: '', body: '' }); export const verificationEmail = (_s, _p, code) => ({ subject: '', body: 'Código: ' + code }); export { ${['welcomeEmail', 'newDeviceEmail', 'credentialEmail', 'reportReceiptEmail', 'reportDecisionEmail', 'activityEmail', 'reservedSafetyEmail'].map((k) => `nada as ${k}`).join(', ')} };` : undefined) };

/** Os ficheiros partilhados trazem no nome todas as páginas que os usam: fica só a primeira parte. */
const short = (name: string) => name.split('~')[0]!.replace(/\.css$/, '');

export default defineConfig({
  base,
  envPrefix: [],
  define: {'import.meta.env.VITE_API':JSON.stringify(process.env.VITE_API==='1'?'1':''),'import.meta.env.VITE_REVIEW_PREFIX':JSON.stringify(reviewPrefixBuild?'1':'')},
  plugins: [
    // O StyleX compila os estilos para classes atómicas; tem de correr antes do React.
    stylex.vite({ useCSSLayers: true, enableFontSizePxToRem: true, cssInjectionTarget: (f) => /arranque-/.test(f) }),
    react(), semCorreio, credits, cssMin, early, paintFirst,
    {name:'largo:review-prefix-no-install',apply:'build',transformIndexHtml(html){return reviewPrefixBuild?html.replace(/<link\s+rel=["']manifest["'][^>]*\/?>(?:\r?\n)?/i,''):html;}},
    // Pages não dá controlo sobre todos os cabeçalhos HTTP. CSP e referrer em HTML para a demonstração.
    {name:'largo:demo-csp',apply:'build',transformIndexHtml(){if(process.env.VITE_API)return;return [{tag:'meta',attrs:{'http-equiv':'Content-Security-Policy',content:"default-src 'self';script-src 'self' 'wasm-unsafe-eval';style-src 'self' 'unsafe-inline';img-src 'self' data: blob: https://tile.openstreetmap.org;media-src 'self' blob:;connect-src 'self' https://api.met.no https://api.open-meteo.com https://geocoding-api.open-meteo.com;font-src 'self';worker-src 'self';base-uri 'none';form-action 'self';object-src 'none';frame-src 'none';require-trusted-types-for 'script';trusted-types lusorae"},injectTo:'head-prepend'},{tag:'meta',attrs:{name:'referrer',content:'no-referrer'},injectTo:'head-prepend'}];}},
  ],
  build: {
    target: 'es2022', manifest: true, sourcemap:false,
    // Poucos ficheiros em vez de muitos pequenos: o arranque vai num só, e o que várias páginas usam junta-se por quem o usa.
    // Soltos eram 117 pedidos na primeira visita ao Início. Uma página continua a trazer só o que lhe faz falta (ver scripts/budget.mjs).
    rolldownOptions: { output: { chunkFileNames: (k) => `assets/${short(k.name)}-[hash].js`, assetFileNames: (k) => `assets/${short(k.names[0] ?? 'ficheiro')}-[hash][extname]`, codeSplitting: { groups: [
      { name: 'arranque', tags: ['$initial'], test: /^(?!.*(index\.html|\/src\/main\.tsx))/, priority: 3 },
      // As peças de cada página ficam com elas: a folha da montra não pode pesar em quem não as abre.
      { name: 'comum', test: /^(?!.*features\/montra\/).*(\/(src|core)\/|lucide-react)/, minShareCount: 24, priority: 2 },
      // Na demonstração o motor corre sempre aqui: os bocados pequenos que várias partes dele partilham vêm num pedido só.
      ...(process.env.VITE_API ? [] : [{ name: 'motor', test: /\/core\/(ctx|mentoria|staffAccess|storyBackgrounds|termsVersion|visita|vizinhas)\.ts$/, priority: 1 }]),
      { name: 'icones', test: /lucide-react\/dist\/esm\/icons\//, minShareCount: 5, priority: 1 },
    ] } } },
  },
  // O motor e o servidor correm no Node, como na rede real; só a interface precisa de um navegador a fingir, que custa tempo a abrir em cada ficheiro.
  test: { maxWorkers: 4, projects: [
    { extends: true, test: { name: 'interface', environment: 'jsdom', testTimeout: 20000, hookTimeout: 20000, include: ['src/**/*.test.{ts,tsx}'] } },
    { extends: true, test: { name: 'motor', environment: 'node', testTimeout: 20000, hookTimeout: 20000, include: ['{core,server}/**/*.test.{ts,tsx}'] } },
  ] },
});
