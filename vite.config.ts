import react from '@vitejs/plugin-react';
import stylex from '@stylexjs/unplugin';
import { defineConfig } from 'vitest/config';

// Em GitHub Pages o site vive em /RedeSocial/; localmente vive em /.
const base = process.env.BASE_PATH ? `${process.env.BASE_PATH.replace(/\/+$/, '')}/` : '/';

export default defineConfig({
  base,
  plugins: [
    // O StyleX compila os estilos para classes atómicas; tem de correr antes do React.
    stylex.vite({ useCSSLayers: true, enableFontSizePxToRem: true }),
    react(),
  ],
  build: {
    target: 'es2022', manifest: true,
    // Os ícones da moldura vão num só ficheiro: soltos eram uma dezena de pedidos minúsculos no arranque.
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'moldura', test: /lucide-react\/dist\/esm\/(createLucideIcon|Icon|context|icons\/(bell|calendar-days|clapperboard|compass|house|plus|radio|settings|shield-check|user-round-plus|users-round|user-round|message-circle|bookmark|menu|search|moon|sun|log-out|x))\.m?js/ }] } } },
  },
  test: { environment: 'jsdom', include: ['{src,core,server}/**/*.test.{ts,tsx}'] },
});
