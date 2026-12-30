// HTML autónomo para disponibilização deliberada de informação legal, fora da SPA.
// Não publica, não depende de dados reais, não instala service worker, não escreve no dist da aplicação.
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,readdirSync,writeFileSync,lstatSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';

const ORIGIN='https://lusorae.pt', PREFIX='/informacao-publica';
export const SHOWCASE_ORIGIN='https://demo.lusorae.pt';
import { PUBLIC_LEGAL_FILES } from './public-legal-files.mjs';
export { PUBLIC_LEGAL_FILES };
const path=(file,fragment='')=>ORIGIN+PREFIX+'/'+file+fragment;
const escape=value=>String(value).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const plain=value=>escape(value.replace(/[⟦⟧]/g,''));
const CSS=':root{color-scheme:light dark}body{font-family:system-ui,sans-serif;line-height:1.6;margin:0;padding:1.2rem}header,main,footer{max-width:76ch;margin:auto}nav ul{display:flex;flex-wrap:wrap;gap:.5rem 1.5rem;padding-left:1.4rem}h1,h2,h3{line-height:1.25}a{overflow-wrap:anywhere;text-decoration:underline}a:focus-visible{outline:3px solid currentColor;outline-offset:3px}dd{margin:0 0 1rem}dt{font-weight:bold}.notice{border:2px solid currentColor;padding:.75rem;margin:1rem 0}section{margin-block:2rem}li{margin-block:.35rem}';
const styleHash=createHash('sha256').update(CSS).digest('base64');

function validatedHref(target){
 if(target.startsWith('/')&&!target.startsWith('//')&&!/[\\\u0000-\u0020\u007f]/.test(target)){
  const u=new URL(target,ORIGIN);if(u.origin!==ORIGIN)throw Error('Ligação interna inválida.');
  if(u.pathname==='/privacidade')return path('privacidade.html',u.hash);
  if(u.pathname==='/termos')return path('termos.html',u.hash);
  if(u.pathname==='/regras'&&u.hash==='#seguranca-infantil')return path('seguranca-infantil.html','#seguranca-infantil');
  if(u.pathname==='/contactos'&&u.hash==='#seguranca-infantil')return path('seguranca-infantil.html','#contacto-seguranca-infantil');
  return u.href;
 }
 if(/^mailto:[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(target))return target;
 const u=new URL(target);if(u.protocol!=='https:'||u.username||u.password||/[\\\u0000-\u0020\u007f]/.test(target))throw Error('Ligação externa inválida.');
 return u.href;
}
function rich(value){
 let position=0,out='';
 // Renderização mínima dos únicos formatos usados pelo arquivo: nenhum HTML de origem é executado.
 for(const m of value.matchAll(/\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\)/g)){
  out+=plain(value.slice(position,m.index));position=m.index+m[0].length;
  out+=m[1]!==undefined?`<strong>${plain(m[1])}</strong>`:`<a href="${escape(validatedHref(m[3]))}" rel="noreferrer">${plain(m[2])}</a>`;
 }
 return out+plain(value.slice(position));
}
function block(b){
 if(typeof b==='string')return `<p>${rich(b)}</p>`;
 if(Array.isArray(b.list))return `<ul>${b.list.map(v=>`<li>${rich(v)}</li>`).join('')}</ul>`;
 if(Array.isArray(b.rows))return `<dl>${b.rows.map(([k,v])=>`<dt>${rich(k)}</dt><dd>${rich(v)}</dd>`).join('')}</dl>`;
 throw Error('Bloco legal desconhecido; não publicar.');
}
function section(id,title,body){if(!/^[a-z0-9-]+$/.test(id))throw Error('Identificador de secção inválido.');return `<section id="${id}"><h2>${plain(title)}</h2>${body.map(block).join('')}</section>`;}
// Apenas resumos editoriais dos documentos, sem substituir os textos legais,
// sem contactos condicionais nem recursos dependentes do acesso à beta.
const descriptions=Object.freeze({
 'termos.html':'Consulta os termos e condições do Lusorae: regras de utilização, conta, conteúdos, moderação e possibilidade de recurso.',
 'privacidade.html':'Consulta a política de privacidade do Lusorae: utilização e conservação dos dados pessoais, proteção e exercício dos teus direitos.',
 'seguranca-infantil.html':'Conhece as normas de segurança infantil do Lusorae, as regras de proteção de menores e o procedimento de denúncia de abuso.',
 'apagar-conta.html':'Consulta as orientações para pedir o apagamento da conta ou de dados selecionados do Lusorae, incluindo os limites aplicáveis.',
 'cookies.html':'Conhece os cookies e os dados que o Lusorae guarda no navegador, para que servem e como eliminar o armazenamento no aparelho.',
 'aviso-legal.html':'Consulta as informações legais do Lusorae, a identificação do responsável, os direitos de autor e as referências de terceiros.',
});
function frame(file,title,version,body,lead='',notice='A rede está em beta privada. Esta página autónoma é apenas informação: não inicia sessão, não altera dados e não abre o serviço. As ligações a funcionalidades da rede podem exigir acesso autorizado à beta.'){
 const names={'termos.html':'Termos e condições','privacidade.html':'Política de privacidade','seguranca-infantil.html':'Normas de segurança infantil','apagar-conta.html':'Apagar conta e dados'};
 return `<!doctype html>
<html lang="pt-PT" itemscope itemtype="https://schema.org/WebPage"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'sha256-${styleHash}'; base-uri 'none'; form-action 'none'; connect-src 'none'; worker-src 'none'">
<meta name="referrer" content="no-referrer"><meta name="robots" content="noindex,nofollow">
<title>${plain(title)} | Lusorae</title><link rel="canonical" href="${path(file)}">
<meta name="description" itemprop="description" content="${escape(descriptions[file])}">
<meta itemprop="url" content="${path(file)}"><meta itemprop="inLanguage" content="pt-PT">
<meta property="og:site_name" content="Lusorae"><meta property="og:type" content="website"><meta property="og:locale" content="pt_PT">
<meta property="og:title" content="${plain(title)} | Lusorae"><meta property="og:description" content="${escape(descriptions[file])}"><meta property="og:url" content="${path(file)}">
<meta name="twitter:card" content="summary"><meta name="twitter:title" content="${plain(title)} | Lusorae"><meta name="twitter:description" content="${escape(descriptions[file])}">
<style>${CSS}</style></head><body>
<header><p>Lusorae Rede Social Portuguesa</p><nav aria-label="Informação pública"><ul>${PUBLIC_LEGAL_FILES.map(f=>`<li><a href="${path(f)}"${f===file?' aria-current="page"':''}>${names[f]}</a></li>`).join('')}</ul></nav>
<h1 itemprop="name">${plain(title)}</h1>${lead?`<p>${plain(lead)}</p>`:''}
<p>Versão dos textos legais de origem: <time datetime="${escape(version.split('.')[0])}">${escape(version.split('.')[0])}</time>${escape(version.slice(10))}.</p>
<p class="notice">${plain(notice)}</p></header>
<main id="conteudo">${body}</main>
<footer><p>Documento gerado a partir dos textos legais versionados do Lusorae.</p></footer>
</body></html>\n`;
}
const pick=(documents,route)=>{const d=documents.find(d=>d.path===route);if(!d)throw Error('Documento de origem em falta.');return d;};
const part=(document,id)=>{const p=document.parts.find(p=>p.id===id);if(!p)throw Error('Secção de origem em falta.');return p;};

// O recurso externo só apresenta a via de pedido quando a fonte legal valida o contacto humano.
export function deletionRequestContact(address){
 if(!address)return 'Ainda não existe um contacto humano validado para iniciar um pedido de apagamento fora da beta. Esta orientação não constitui uma via de pedido funcional.';
 if(!/^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(address))throw Error('Contacto verificado inválido.');
 return `Para iniciar um pedido de apagamento de conta e dados do Lusorae sem reinstalar a aplicação, escreve para [${address}](mailto:${address}) com o assunto «Apagar conta Lusorae». Indica apenas o nome de utilizador (@) e um contacto para resposta, se for diferente do remetente. Não é necessário justificar o pedido. O email inicia o pedido, não apaga imediatamente a conta: a equipa verifica a identidade por uma via adequada antes de apagar dados e informa sobre o resultado e eventuais retenções legítimas. Nunca envies palavras-passe, códigos, documentos ou informação sensível por email.`;
}
// O pedido seletivo utiliza o mesmo contacto verificável, sem criar um novo canal.
export function selectiveDeletionRequestContact(address){
 if(!address)return 'Ainda não existe um contacto humano validado para pedidos seletivos fora da beta. Se tiveres acesso autorizado, utiliza as opções da própria aplicação indicadas acima.';
 if(!/^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(address))throw Error('Contacto verificado inválido.');
 return `Para pedir o apagamento de outros dados pessoais específicos sem apagar a conta, escreve para [${address}](mailto:${address}) com o assunto «Apagar dados selecionados Lusorae». Indica o teu nome de utilizador (@), as categorias ou os dados que pretendes apagar, sem incluir os próprios dados sensíveis, e um contacto para resposta se necessário. A conta mantém-se ativa salvo se solicitares também o seu apagamento. A equipa verifica a identidade por uma via adequada, avalia o pedido e informa sobre o resultado e eventuais retenções legítimas. Nunca envies palavras-passe, códigos, documentos ou informação sensível por email.`;
}
async function readLegalSource(root){
 const terms=readFileSync(join(root,'core/termsVersion.ts'),'utf8'),version=terms.match(/export const TERMS = '([0-9]{4}-[0-9]{2}-[0-9]{2}\.[a-f0-9]{16})';/)?.[1];
 if(!version)throw Error('Identificador legal não reconhecido.');
 const archive=JSON.parse(readFileSync(join(root,'docs/conformidade/versoes-legais',version+'.json'),'utf8'));
 if(archive.version!==version||archive.date!==version.split('.')[0]||archive.version!==archive.date+'.'+createHash('sha256').update(JSON.stringify(archive.documents)).digest('hex').slice(0,16))throw Error('Arquivo legal inválido; não publicar.');
 // A comparação impede gerar uma versão arquivada que já não seja a usada pela aplicação.
 const live=await build({entryPoints:[join(root,'src/legal/textos.ts')],bundle:true,format:'esm',write:false,logLevel:'error'});
 const {DOCS,PRIVACY_CONTACT}=await import(`data:text/javascript;base64,${Buffer.from(live.outputFiles[0].contents).toString('base64')}`);
 if(JSON.stringify(DOCS.filter(d=>!d.guide))!==JSON.stringify(archive.documents))throw Error('Textos atuais e arquivo legal divergem; não publicar.');
 return {archive,version,PRIVACY_CONTACT};
}
function writeDocuments(out,pages,files){
 if(!out)throw Error('Indica diretório de saída próprio e vazio.');
 const target=resolve(out);
 // Diretório separado: impede misturar páginas públicas com a SPA ou sobrescrever ficheiros existentes.
 try{mkdirSync(target,{recursive:false});}catch(e){if(e.code!=='EEXIST')throw e;}
 const stat=lstatSync(target);if(!stat.isDirectory()||stat.isSymbolicLink()||readdirSync(target).length!==0)throw Error('Diretório de saída tem de ser próprio, vazio e não simbólico.');
 for(const file of files)writeFileSync(join(target,file),pages[file],{flag:'wx',mode:0o644});
 return files.map(file=>({file,sha256:createHash('sha256').update(pages[file]).digest('hex')}));
}
export async function buildPublicLegal(out,root=process.cwd(),publicOrigin=ORIGIN){
 if(![ORIGIN,SHOWCASE_ORIGIN].includes(publicOrigin))throw Error('Origem pública não autorizada.');
 if(!out)throw Error('Indica diretório de saída próprio e vazio.');
 const {archive,version,PRIVACY_CONTACT}=await readLegalSource(root);
 const termsDoc=pick(archive.documents,'/termos'),privacy=pick(archive.documents,'/privacidade'),rules=pick(archive.documents,'/regras'),contacts=pick(archive.documents,'/contactos');
 const child=part(rules,'seguranca-infantil'),childContact=part(contacts,'seguranca-infantil'),rights=part(privacy,'direitos'),who=part(privacy,'quem');
 const deletion=rights.body.find(b=>Array.isArray(b.list))?.list?.find(line=>line.startsWith('**Apagar**'));
 if(!deletion)throw Error('Direito de apagamento não encontrado no documento de origem.');
 const pages={
  'termos.html':frame('termos.html',termsDoc.title,version,section('resumo','Em poucas palavras',[{list:termsDoc.short}])+termsDoc.parts.map(p=>section(p.id,p.title,p.body)).join(''),termsDoc.lead),
  'privacidade.html':frame('privacidade.html',privacy.title,version,section('resumo','Em poucas palavras',[{list:privacy.short}])+privacy.parts.map(p=>section(p.id,p.title,p.body)).join(''),privacy.lead),
  'seguranca-infantil.html':frame('seguranca-infantil.html',child.title,version,section(child.id,'Proteção de menores e denúncia de abuso',child.body)+section('contacto-seguranca-infantil',childContact.title,childContact.body)),
  'apagar-conta.html':frame('apagar-conta.html',PRIVACY_CONTACT?'Pedir apagamento da conta e dos dados':'Orientação para apagar conta e dados',version,section('orientacao','Como pedir o apagamento',[
   deletionRequestContact(PRIVACY_CONTACT),
   'Esta página estática não recebe nem executa pedidos de apagamento. Não é necessário reinstalar a aplicação.',
   'Se tens acesso autorizado à beta, podes usar diretamente a via interativa [Apagar conta e dados](/apagar-conta), no navegador, com autenticação legítima e confirmação da conta própria. A beta privada ainda restringe o acesso a essa via.',
   deletion,
   'Consulta a [Política de privacidade — conservação](/privacidade#tempo) e os [direitos](/privacidade#direitos) para conhecer os dados e limites aplicáveis. Não envies palavras-passe, códigos ou documentos.',
  ])+section('prazo-resposta','Prazo de resposta aos pedidos',[
   'Nos pedidos de apagamento de conta e dados selecionados, o artigo 12.º, n.º 3, do RGPD exige que sejam comunicadas as medidas tomadas sem demora injustificada e no prazo de um mês após a receção do pedido. Quando necessário, esse prazo pode ser prolongado até mais dois meses, em função da complexidade e do número de pedidos. No primeiro mês, tens de ser informado da prorrogação e do motivo da demora.',
   'Este é o prazo de resposta ao pedido, não uma promessa de apagamento imediato nem uma autorização para adiar indevidamente o apagamento. Consulta os teus [direitos na Política de privacidade](/privacidade#direitos).',
  ])+section('dados-selecionados','Apagar dados selecionados sem apagar a conta',[
   'No Lusorae Rede Social Portuguesa podes apagar conteúdos teus sem apagar a conta. Se tens acesso autorizado à aplicação, inicia sessão com a tua conta e segue estes passos:',
   {list:[
    'Publicações próprias: abre a publicação, escolhe «Mais opções» e «Apagar». Esta ação retira também os anexos associados à publicação, incluindo fotografias e vídeos, sem eliminar a conta.',
    'Fotografias e vídeos próprios num álbum: abre o álbum, escolhe «Opções do álbum», «Escolher fotografias», seleciona os conteúdos que pretendes retirar e confirma «Apagar». Retirar conteúdos de um álbum não elimina necessariamente outras cópias ou publicações que ainda os referenciem.',
    'Mensagens que enviaste: abre a conversa, escolhe «Opções da mensagem» e «Apagar para todos»; confirma a ação. «Apagar para mim» remove a mensagem apenas da tua vista. O apagamento não remove cópias que os destinatários tenham guardado fora do serviço.',
   ]},
   selectiveDeletionRequestContact(PRIVACY_CONTACT),
   'O apagamento está sujeito a limites legítimos, incluindo obrigações de conservação, segurança, prova e direitos de terceiros. Consulta a [Política de privacidade — prazos de conservação](/privacidade#tempo) e os [direitos](/privacidade#direitos) para saber mais.',
  ])+section('contacto','Contacto e perda de acesso',who.body),'Lusorae — conta e dados associados.',PRIVACY_CONTACT?'A rede está em beta privada. A via por email abaixo permite iniciar o pedido sem entrar na beta. Esta página não inicia sessão, não altera dados e não abre o serviço.':undefined),
 };
 // Na demonstração, só as ligações aos quatro documentos estáticos mudam de origem.
 // Acessos funcionais e pedido interativo continuam na rede real protegida.
 if(publicOrigin!==ORIGIN)for(const file of PUBLIC_LEGAL_FILES)pages[file]=pages[file].replaceAll(ORIGIN+PREFIX+'/',publicOrigin+PREFIX+'/');
 const files=writeDocuments(out,pages,PUBLIC_LEGAL_FILES);
 return {version,publicOrigin,accountDeletion:{path:PREFIX+'/apagar-conta.html',requestChannel:PRIVACY_CONTACT?'email-contact-validated-in-source':'blocked-unverified-contact',publicAvailability:'not-verified-by-build'},files};
}
// Candidatos NÃO publicados: a lista usada pela demonstração e pelas sondas do
// VPS continua limitada aos quatro documentos autorizados em PUBLIC_LEGAL_FILES.
export const CANDIDATE_LEGAL_FILES=Object.freeze(['cookies.html','aviso-legal.html']);
function withoutPrivateLinks(value){
 return value.replace(/\[([^\]]+)\]\(([^)]+)\)/g,(original,label,to)=>{
  const href=validatedHref(to);
  if(!href.startsWith(ORIGIN+'/'))return original;
  return PUBLIC_LEGAL_FILES.some(file=>new URL(href).pathname===PREFIX+'/'+file)?original:label;
 });
}
function candidateBlock(b){
 if(typeof b==='string')return withoutPrivateLinks(b);
 if(Array.isArray(b.list))return {list:b.list.map(withoutPrivateLinks)};
 if(Array.isArray(b.rows))return {rows:b.rows.map(row=>row.map(withoutPrivateLinks))};
 throw Error('Bloco legal desconhecido; não publicar.');
}
/** Exportação autónoma para revisão local; não acrescenta rotas nem arquivos à compilação. */
export async function buildAdditionalPublicLegalCandidates(out,root=process.cwd()){
 if(!out)throw Error('Indica diretório de saída próprio e vazio.');
 const {archive,version}=await readLegalSource(root),pages={};
 for(const file of CANDIDATE_LEGAL_FILES){
  const doc=pick(archive.documents,'/'+file.replace(/\.html$/,''));
  const body=section('resumo','Em poucas palavras',[{list:doc.short.map(withoutPrivateLinks)}])+doc.parts.map(p=>section(p.id,p.title,p.body.map(candidateBlock))).join('');
  pages[file]=frame(file,doc.title,version,body,doc.lead,'A rede está em beta privada. Este documento autónomo é apenas informação: não inicia sessão, não altera dados e não abre o serviço. As funcionalidades da rede exigem acesso autorizado à beta.');
 }
 return {version,publicOrigin:ORIGIN,publicAvailability:'candidate-not-published',files:writeDocuments(out,pages,CANDIDATE_LEGAL_FILES)};
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{
  if(process.argv.length!==3)throw Error('Uso: node scripts/public-legal.mjs DIRETORIO_VAZIO');
  const result=await buildPublicLegal(process.argv[2]);process.stdout.write(JSON.stringify(result,null,2)+'\n');
 }catch(e){console.error('Build legal autónomo recusado:',e instanceof Error?e.message:'erro');process.exitCode=1;}
}
