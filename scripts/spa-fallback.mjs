// O GitHub Pages não conhece as rotas da aplicação: ao servir o mesmo HTML como 404,
// um endereço direto (ex.: /explorar) arranca a aplicação e esta resolve a rota.
import { copyFileSync } from 'node:fs';
copyFileSync('dist/index.html', 'dist/404.html');

// Lista do que o service worker guarda para abrir sem rede.
import { readdirSync, writeFileSync } from 'node:fs';
writeFileSync('dist/ficheiros.json', JSON.stringify([...readdirSync('dist/assets').map((f) => `assets/${f}`), ...readdirSync('dist/fonts').map((f) => `fonts/${f}`), 'favicon.svg', 'icon-192.png', 'manifest.webmanifest']));
