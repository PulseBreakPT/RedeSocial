import react from '@vitejs/plugin-react';
import stylex from '@stylexjs/unplugin';
import { transform } from 'esbuild';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

// Em GitHub Pages o site vive em /RedeSocial/; localmente vive em /.
const base = process.env.BASE_PATH ? `${process.env.BASE_PATH.replace(/\/+$/, '')}/` : '/';

/** Cantos contínuos: a curva começa mais cedo e não se nota onde acaba a reta. Só nas peças de 12, 16 e 24; círculos e pílulas ficam como estão. */
const smooth = (css: string) => css.replace(/border-radius:((?:(?:12|16|24)px|0)(?: (?:12px|16px|24px|0))*)(?=[;}])/g, (all, v: string) => (v === '0' ? all : `${all};corner-shape:superellipse(1.4)`));

/** O StyleX junta as regras depois de o Vite minificar o CSS: aqui passa-se outra vez, já com tudo dentro. */
const cssMin: Plugin = {
  name: 'largo:css', apply: 'build',
  generateBundle: { order: 'post', async handler(_, bundle) { for (const f of Object.values(bundle)) if (f.type === 'asset' && f.fileName.endsWith('.css')) f.source = smooth((await transform(String(f.source), { loader: 'css', minify: true })).code); } },
};

export default defineConfig({
  base,
  envPrefix: [],
  define: {'import.meta.env.VITE_API':JSON.stringify(process.env.VITE_API==='1'?'1':'')},
  plugins: [
    // O StyleX compila os estilos para classes atómicas; tem de correr antes do React.
    stylex.vite({ useCSSLayers: true, enableFontSizePxToRem: true }),
    react(), cssMin,
    // Pages não dá controlo sobre todos os cabeçalhos HTTP. CSP e referrer em HTML para a demonstração.
    {name:'largo:demo-csp',apply:'build',transformIndexHtml(){if(process.env.VITE_API)return;return [{tag:'meta',attrs:{'http-equiv':'Content-Security-Policy',content:"default-src 'self';script-src 'self' 'wasm-unsafe-eval';style-src 'self' 'unsafe-inline';img-src 'self' data: blob: https://tile.openstreetmap.org;media-src 'self' blob:;connect-src 'self' https://api.met.no https://api.open-meteo.com https://geocoding-api.open-meteo.com;font-src 'self';worker-src 'self';base-uri 'none';form-action 'self';object-src 'none';frame-src 'none'"},injectTo:'head-prepend'},{tag:'meta',attrs:{name:'referrer',content:'no-referrer'},injectTo:'head-prepend'}];}},
  ],
  build: {
    target: 'es2022', manifest: true, sourcemap:false,
    // Os ícones da moldura vão num só ficheiro: soltos eram uma dezena de pedidos minúsculos no arranque.
    // Os que várias páginas usam vão noutro: soltos eram sessenta ficheiros, e o arranque trazia a lista de todos.
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'moldura', test: /lucide-react\/dist\/esm\/(createLucideIcon|Icon|context|icons\/(gauge|chevron-down|arrow-left|check|life-buoy|ellipsis-vertical|panel-left-close|panel-left-open|shield-exclamation-point|bell|coffee|hourglass|rotate-ccw-clock|calendar-days|chevrons-up-down|clapperboard|compass|house|plus|radio|settings|shield-check|user-round-plus|users-round|user-round|message-circle|bookmark|search|moon|sun|sun-moon|log-out|x))\.m?js/, priority: 2 }, { name: 'icones', test: /lucide-react\/dist\/esm\/icons\//, minShareCount: 2, priority: 1 }] } } },
  },
  test: { environment: 'jsdom', maxWorkers:4, testTimeout:20000, hookTimeout:20000, include: ['{src,core,server}/**/*.test.{ts,tsx}'] },
});
