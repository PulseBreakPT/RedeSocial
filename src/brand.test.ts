import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {FIRST_COVER, LAST_COVER} from '../core/covers';
import {coverStyle, groupCover, illustrations} from './features/coverArt';
import {FLOOR_NAMES} from './ui/floor';
import {STORY_ART, STORY_COLORS} from '../core/storyBackgrounds';
import {ground} from './features/story/looks';
import {mini} from './features/mini';
import {BRAND} from './brand';
import {DOCS} from './legal/textos';
const read=(p:string)=>readFileSync(p,'utf8');

describe('identidade pública Lusorae',()=>{
 it('alinha marca, arranque HTML, PWA, Android e documentos legais atuais',()=>{
  expect(BRAND).toBe('Lusorae');
  const html=read('index.html');
  expect(html).toContain('<title>Lusorae</title>');
  expect(html).toContain('aria-label="A abrir o Lusorae"');
  expect(html).not.toContain('Largo');
  const manifest=JSON.parse(read('public/manifest.webmanifest'));
  expect(manifest.name).toBe(BRAND);expect(manifest.short_name).toBe(BRAND);
  expect(read('android/app/src/main/res/values/strings.xml')).toContain('>Lusorae</string>');
  expect(JSON.stringify(DOCS)).not.toMatch(/\blargo\b/i);
  expect(read('scripts/public-legal.mjs')).not.toContain('Lusorae (Largo)');
 });
 it('usa o mesmo desenho no arranque e depois de abrir a aplicação',()=>{
  const html=read('index.html'), react=read('src/ui/Mark.tsx');
  for (const id of ['lusorae','lusorae-nome']) {
   expect(html).toContain('<symbol id="'+id+'"');
   expect(react).toContain('href="#'+id+'"');
  }
  expect(html).toContain('href="#lusorae"');
  for(const [name,w,h] of [['apple-touch-icon',180,180],['favicon-16',16,16],['favicon-32',32,32],['favicon-48',48,48],['favicon-96',96,96],['apple-touch-icon-152',152,152],['apple-touch-icon-167',167,167],['lusorae-1200x630',1200,630],['badge',96,96],['lusorae-resumo',1200,600]] as const){
   const b=readFileSync('public/'+name+'.png');
   expect([b.readUInt32BE(16),b.readUInt32BE(20)]).toEqual([w,h]);
  }
 });
 it('mantém as duas prévias sociais PNG abaixo de 95 kB sem mudar o formato',()=>{
  const bytes=['lusorae-1200x630.png','lusorae-resumo.png'].reduce((n,f)=>n+readFileSync('public/'+f).length,0);
  expect(bytes).toBeLessThanOrEqual(95000);
 });
 it('aplica a identidade azul original em todas as superfícies da marca',()=>{
  const html=read('index.html'),landing=read('docs/seguranca/assets/lusorae-public-landing.html');
  expect(html).toContain('fill="light-dark(#2a5cea, #ffffff)"');
  expect(html).toContain('fill="light-dark(#2a5cea, #7198ff)"');
  expect(landing).toContain('--marca: #2a5cea; --logo-bubble: #2a5cea');
  expect(landing).toContain('--marca: #ffffff; --logo-bubble: #7198ff');
  for(const [variant,colors] of [['dia',['#191919','#2A5CEA']],['noite',['#7198FF','#FFFFFF']]] as const){
   const symbol=read('src/art/marca/simbolo-'+variant+'.svg'),slogan=read('src/art/marca/slogan-'+variant+'.svg');
   expect([...new Set([...slogan.matchAll(/fill="([^"]+)"/g)].map(m=>m[1]))].sort()).toEqual([...colors].sort());
   for(const match of symbol.matchAll(/d="([^"]+)"/g))expect(html).toContain(match[1]);
  }
  // A entrada e as páginas de texto têm sempre o topo preto: a marca que lá está é a que se lê sobre preto.
  expect(read('src/pages/Entry.tsx')).toContain('simbolo-noite.svg');
  expect(read('src/legal/Frame.tsx')).toContain('slogan-noite.svg');
  for(const file of ['src/pages/Entry.tsx','src/legal/Frame.tsx'])expect(read(file)).not.toContain('-dia.svg');
 });
 it('reserva os padrões originais e só oferece ilustrações locais com identificadores estáveis',()=>{
  expect(FIRST_COVER).toBe(FLOOR_NAMES.length);
  for(let i=0;i<FIRST_COVER;i++)expect(coverStyle(i,false,true)).toBeUndefined();
  expect(illustrations.at(-1)?.index).toBe(LAST_COVER);
  expect(illustrations.slice(0,8).map(x=>x.key)).toEqual(['ria','grupo','calcada','esplanada','amigos','mesa','conversa','concerto']);
  expect(new Set(illustrations.map(x=>coverStyle(x.index,true,true)?.backgroundImage)).size).toBe(24);
  for(const {index,src,key,motif} of illustrations){
   if (key.includes('-')) {
    expect(motif).toContain(key.split('-')[0]+'.webp');
    expect(coverStyle(index,true,true)?.backgroundImage).toContain(motif);
   }
   expect(mini(key)).toContain(key+'.webp');
   expect(src).toMatch(/\.webp(?:\?no-inline)?$/);
   expect(coverStyle(index,true,true)?.backgroundImage).toContain(src);
  }
  expect(coverStyle(LAST_COVER+1,false,true)).toBeUndefined();
 });
 it('escolhe a capa da comunidade pelo assunto e mantém um padrão para tópicos livres',()=>{
  const keys = ['grupo','janelas','cafes-papel','barco-azul'];
  expect(['Sem assunto',' Música ', 'comida','natureza'].map(topic=>illustrations[groupCover(topic)-FIRST_COVER]?.key)).toEqual(keys);
 });
 it('separa miniaturas e fundos de histórias e mantém as seis cores antigas',()=>{
  for (let i=0;i<STORY_COLORS;i++) expect(ground(i,true).backgroundImage).not.toContain('webp');
  for (const [i,key] of STORY_ART.entries()) {
   expect(ground(i+STORY_COLORS,true).backgroundImage).toContain('/mini/h-'+key+'.webp');
   expect(ground(i+STORY_COLORS).backgroundImage).toContain('/verticais/'+key+'.webp');
  }
 });
 it('a marca está também nos rótulos do feed, miniaturas das histórias e ficheiros exportados',()=>{
  const texts = [
   ['src/features/Today.tsx','Hoje no Lusorae','Hoje no largo'],
   ['src/features/PostList.tsx','O Lusorae ainda está sossegado','O largo ainda está sossegado'],
   ['src/features/story/Tray.tsx','lusorae.pt','largo.pt'],
   ['src/pages/Settings.tsx','codigos-lusorae.txt','codigos-largo.txt'],
   ['src/pages/Settings.tsx','lusorae-dados.html','largo-dados.html'],
   ['src/pages/Settings.tsx','lusorae-dados.json','largo-dados.json'],
   ['src/pages/Activity.tsx','download(`lusorae-${kind}.txt','download(`largo-${kind}.txt'],
   ['src/pages/Us.tsx','download(`lusorae-${p.handle}.txt','download(`largo-${p.handle}.txt'],
   ['src/ui/save-media.ts','a.download = `lusorae-','a.download = `largo-'],
   ['src/features/admin/accounts.tsx','download(`lusorae-conta-','download(`largo-conta-'],
   ['src/features/admin/log.tsx','lusorae-registo.csv','largo-registo.csv'],
   ['src/features/admin/operations.tsx','csv(`lusorae-','csv(`largo-'],
   ['src/features/admin/overview.tsx','file={`lusorae-','file={`largo-'],
   ['src/ui/floor.ts','Mar aberto','Mar largo'],
   ['src/lib/ics.ts','PRODID:-//Lusorae//PT','PRODID:-//Largo//PT'],
  ];
  for(const [path,correct,legacy] of texts){const text=read(path!);expect(text,path).toContain(correct!);expect(text,path).not.toContain(legacy!);}
  expect(read('src/features/PostList.tsx')).not.toContain('Já deste a volta ao largo.');
  expect(read('src/features/story/Tray.tsx')).not.toContain("text: 'largo'");
 });
 it('não muda a API, identidade PWA nem os identificadores persistentes',()=>{
  const manifest=JSON.parse(read('public/manifest.webmanifest'));
  expect(manifest.id).toBe('.');expect(manifest.start_url).toBe('.');expect(manifest.scope).toBe('.');
  expect(read('server/app.ts')).toContain('X-Largo-Account');
  expect(read('src/lib/ics.ts')).toContain('UID:${e.id}@largo');
 });
});
