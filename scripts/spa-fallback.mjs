// Depois do Vite: o que cada endereço devolve antes de a aplicação arrancar.
import { build } from 'esbuild';
import { copyFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { licences, noticesText } from './licencas.mjs';
import { buildPublicLegal } from './public-legal.mjs';
import { renderHelpFallback, renderInformationFallbackNav } from './help-fallback.mjs';

/** Endereço público, sem barra no fim. Sem ele fica a marca %SITE%, que o servidor troca pelo `PUBLIC_URL` ao arrancar. */
const reviewPrefix=process.env.LUSORAE_REVIEW_PREFIX_BUILD==='1', reviewBase='/__lusorae_review/app';
if(reviewPrefix&&(process.env.VITE_API!=='1'||process.env.BASE_PATH?.replace(/\/+$/,'')!==reviewBase))throw Error('Build review prefixado inválido.');
const SITE = reviewPrefix?'%SITE%'+reviewBase:process.env.SITE_URL ? new URL(process.env.SITE_URL).href.replace(/\/+$/, '') : '%SITE%';
const canonical='https://lusorae.pt';
const linkFor=to=>to[0]==='/'?SITE+to:reviewPrefix&&(to===canonical||to.startsWith(canonical+'/'))?SITE+(to.slice(canonical.length)||'/'):to;
const noindex=reviewPrefix?'<meta name="robots" content="noindex,nofollow" />\n    ':'';
const load = async (path) => import(`data:text/javascript;base64,${Buffer.from((await build({ entryPoints: [path], bundle: true, format: 'esm', write: false, logLevel: 'error' })).outputFiles[0].contents).toString('base64')}`);
const { DOCS } = await load('src/legal/textos.ts'), { HELP } = await load('src/legal/ajuda.ts'), { LETTERS } = await load('src/legal/letras.ts');

// ---------- as páginas que se abrem sem conta ----------
// Cada uma tem o seu ficheiro: assim o motor de busca recebe 200 (e não o 404 do GitHub Pages), com título e resumo próprios,
// e quem não tem JavaScript lê na mesma o texto.
const esc = (v) => v.replace(/[&<>"]/g, (k) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[k]);
const rich = (v) => esc(v).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, name, to) => `<a href="${linkFor(to)}">${name}</a>`).replace(/[⟦⟧]/g, '');
const block = (b) => (typeof b === 'string' ? `<p>${rich(b)}</p>` : b.list ? `<ul>${b.list.map((k) => `<li>${rich(k)}</li>`).join('')}</ul>` : `<dl>${b.rows.map(([k, v]) => `<dt>${rich(k)}</dt><dd>${rich(v)}</dd>`).join('')}</dl>`);
const PAGES = [
  ...DOCS.map((d) => ({ ...d, html: d.parts.map((p) => `<h2>${esc(p.title)}</h2>${p.body.map(block).join('')}`).join('') })),
  { path: '/ajuda', title: 'Ajuda', lead: 'Respostas às dúvidas mais comuns sobre entrar, publicar, conversar e gerir a conta.', html: renderHelpFallback(HELP,esc,block) },
  { path: '/licencas', title: 'Licenças', lead: 'O Lusorae também se faz com o que outras pessoas criaram e partilharam. Aqui está quem são.', html: `<h2>Letras</h2><ul>${LETTERS.map((k) => `<li><a href="${k.url}">${esc(k.name)}</a>: ${esc(k.by)}. SIL Open Font License 1.1.</li>`).join('')}</ul><h2>Código</h2><p><a href="${reviewPrefix?SITE+'/fonts/LICENCAS-CODIGO.txt':'fonts/LICENCAS-CODIGO.txt'}">Avisos originais completos e licenças do código (texto)</a></p><ul>${licences().list.map((k) => `<li><a href="${k.url}">${esc(k.name)}</a> ${esc(k.version)}, ${esc(k.licence)}. ${esc(k.by.join(' '))}</li>`).join('')}</ul>` },
  { path: '/apagar-conta', title: 'Apagar conta e dados — Lusorae', lead: 'Pede o apagamento da tua conta e dos dados associados no navegador, sem reinstalar a aplicação.', html: '<p>Ativa JavaScript para confirmar a tua identidade e pedir o apagamento nesta página. Não envies palavras-passe por email. Consulta a <a href="'+SITE+'/privacidade">Política de privacidade</a>.</p>' },
  { path: '/denunciar', title: 'Denunciar conteúdo', lead: 'Denuncia conteúdo ilegal ou que quebra as regras, mesmo sem teres conta.', html: '<p>Este formulário precisa de JavaScript.</p>' },
];
const swap = (html, from, to) => { if (!html.includes(from)) throw new Error(`index.html mudou: falta ${from}`); return html.replace(from, () => to); };
const shell = readFileSync('dist/index.html', 'utf8'), titled = /<title>([^<]*)<\/title>/.exec(shell)[0], about = /<meta name="description" content="([^"]*)"/.exec(shell)[1], brand = /<title>([^<]*)</.exec(shell)[1];
/** A imagem e o resumo que aparecem quando se envia a ligação a alguém. */
const card = (title, text, legal = false) => reviewPrefix?'':`<meta property="og:site_name" content="${brand}" /><meta property="og:locale" content="pt_PT" /><meta property="og:type" content="website" /><meta property="og:title" content="${esc(title)}" /><meta property="og:description" content="${esc(text)}" /><meta property="og:image" content="${SITE}/${legal ? 'lusorae-1200x630.png' : 'lusorae-partilha.jpg'}" />
    <meta property="og:image:type" content="image/${legal ? 'png' : 'jpeg'}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="Lusorae. Uma conversa puxa outra.${legal ? '' : ' Dois amigos na esplanada à beira-mar.'}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(title)}" />
    <meta name="twitter:description" content="${esc(text)}" />
    <meta name="twitter:image" content="${SITE}/lusorae-resumo.png" />
    <meta name="twitter:image:alt" content="Lusorae. Uma conversa puxa outra." />`;
for (const p of PAGES) {
  let html = swap(shell, titled, `<title>${esc(p.title)} | ${brand}</title>\n    <link rel="canonical" href="${SITE}${p.path}" />\n    ${noindex}${card(p.title, p.lead, true)}`);
  html = swap(html, `content="${about}"`, `content="${esc(p.lead)}"`);
  html = html.replace(/<noscript>[\s\S]*?<\/noscript>/, () => `<noscript><main><h1>${esc(p.title)}</h1><p>${esc(p.lead)}</p>${p.html}${renderInformationFallbackNav(p.path,linkFor)}</main></noscript>`);
  writeFileSync(`dist${p.path}.html`, html);
}
writeFileSync('dist/index.html', swap(shell, titled, `${titled}\n    ${noindex}${card(brand, about)}`));

// O GitHub Pages não conhece as rotas da aplicação: ao servir o mesmo HTML como 404,
// um endereço direto (ex.: /explorar) arranca a aplicação e esta resolve a rota.
copyFileSync('dist/index.html', 'dist/404.html');

// ---------- motores de busca ----------
// Só o que é de todos: os perfis e as publicações pedem conta e ficam de fora (o servidor junta-lhes `noindex`).
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${(reviewPrefix?[]:['/', ...PAGES.map((p) => p.path)]).map((p) => `  <url><loc>${SITE}${p}</loc></url>`).join('\n')}\n</urlset>\n`);
writeFileSync('dist/robots.txt', reviewPrefix?'User-agent: *\nDisallow: /\n':`User-agent: *\nDisallow: ${SITE === '%SITE%' ? '' : new URL(SITE).pathname.replace(/\/$/, '')}/api/\n\nSitemap: ${SITE}/sitemap.xml\n`);

// Lista do que o service worker guarda para abrir sem rede.
writeFileSync('dist/ficheiros.json', JSON.stringify([...readdirSync('dist/assets').filter((f)=>!/^\d{4}-\d{2}-\d{2}\.[a-f0-9]{16}-/.test(f)).map((f) => `assets/${f}`), ...readdirSync('dist/fonts').map((f) => `fonts/${f}`), 'favicon.svg', 'icon-192.png', 'badge.png', 'manifest.webmanifest']));

// Avisos integrais dos pacotes, independentes do JavaScript e sem descarregamento na instalação offline.
writeFileSync('dist/fonts/LICENCAS-CODIGO.txt', noticesText());

// Publica apenas os quatro HTML autónomos na demonstração estática já autorizada.
// A compilação da rede real não recebe estes ficheiros; o gate permanece fechado.
if (!process.env.VITE_API) {
  const info=await buildPublicLegal('dist/informacao-publica',process.cwd());
  console.log('Documentos autónomos do domínio canónico:', JSON.stringify(info));
}
