import react from '@vitejs/plugin-react';
import stylex from '@stylexjs/unplugin';
import { transform } from 'esbuild';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

// Em GitHub Pages o site vive em /RedeSocial/; localmente vive em /.
const base = process.env.BASE_PATH ? `${process.env.BASE_PATH.replace(/\/+$/, '')}/` : '/';

/** O StyleX junta as regras depois de o Vite minificar o CSS: aqui passa-se outra vez, já com tudo dentro. */
const cssMin: Plugin = {
  name: 'largo:css', apply: 'build',
  generateBundle: { order: 'post', async handler(_, bundle) { for (const f of Object.values(bundle)) if (f.type === 'asset' && f.fileName.endsWith('.css')) f.source = (await transform(String(f.source), { loader: 'css', minify: true })).code; } },
};

export default defineConfig({
  base,
  plugins: [
    // O StyleX compila os estilos para classes atómicas; tem de correr antes do React.
    stylex.vite({ useCSSLayers: true, enableFontSizePxToRem: true }),
    react(), cssMin,
  ],
  build: {
    target: 'es2022', manifest: true,
    // Os ícones da moldura vão num só ficheiro: soltos eram uma dezena de pedidos minúsculos no arranque.
    // Os que várias páginas usam vão noutro: soltos eram sessenta ficheiros, e o arranque trazia a lista de todos.
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'moldura', test: /lucide-react\/dist\/esm\/(createLucideIcon|Icon|context|icons\/(gauge|chevron-down|arrow-left|check|life-buoy|ellipsis-vertical|panel-left-close|panel-left-open|shield-exclamation-point|bell|coffee|hourglass|rotate-ccw-clock|calendar-days|chevrons-up-down|clapperboard|compass|house|plus|radio|settings|shield-check|user-round-plus|users-round|user-round|message-circle|bookmark|search|moon|sun|log-out|x))\.m?js/, priority: 2 }, { name: 'icones', test: /lucide-react\/dist\/esm\/icons\//, minShareCount: 2, priority: 1 }] } } },
  },
  test: { environment: 'jsdom', include: ['{src,core,server}/**/*.test.{ts,tsx}'] },
});
