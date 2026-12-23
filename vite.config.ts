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
  build: { target: 'es2022', manifest: true },
  test: { environment: 'jsdom', include: ['{src,core,server}/**/*.test.{ts,tsx}'] },
});
