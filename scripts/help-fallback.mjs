// A mesma estrutura da Ajuda React, com as mesmas âncoras também sem JavaScript.
export function renderHelpFallback(help,esc,block){
 const ids=new Set();
 const id=value=>{if(!/^[a-z0-9-]+$/.test(value)||ids.has(value))throw Error('Âncora de ajuda inválida ou duplicada.');ids.add(value);return value;};
 return help.map(g=>`<h2 id="${id(g.id)}">${esc(g.title)}</h2>${g.asks.map(k=>`<h3 id="${id(k.id)}">${esc(k.q)}</h3>${k.a.map(block).join('')}`).join('')}`).join('');
}

// A moldura React oferece navegação; a versão HTML mantém um percurso mínimo
// para as três páginas informativas existentes, sem criar rotas de conta.
export function renderInformationFallbackNav(current,linkFor){
 const links=[['/sobre','Sobre o Lusorae'],['/ajuda','Ajuda'],['/privacidade','Política de privacidade']];
 return `<nav aria-label="Informação e ajuda"><ul>${links.filter(([path])=>path!==current).map(([path,label])=>`<li><a href="${linkFor(path)}">${label}</a></li>`).join('')}</ul></nav>`;
}
