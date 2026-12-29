import { createHash } from 'node:crypto';
const links=['/entrar','/informacao-publica/termos.html','/informacao-publica/privacidade.html','/informacao-publica/seguranca-infantil.html','/informacao-publica/apagar-conta.html'];
const digest=b=>createHash('sha256').update(b).digest('hex');
export function validateLanding(bytes) {
 if(!Buffer.isBuffer(bytes)||bytes.length<1024||bytes.length>100000)throw Error('HTML público fora do limite');
 const h=bytes.toString('utf8');
 if (!h.startsWith('<!doctype html>')||!/<meta name="robots" content="noindex,nofollow">/.test(h)||!/<link rel="canonical" href="https:\/\/lusorae\.pt\/">/.test(h)||!h.includes('reservado a pessoas autorizadas'))throw Error('Barreira ou identidade pública não reconhecida');
 if (/<\s*(?:script|form|iframe|img|source|object|embed|base|audio|video|foreignObject)\b|\s(?:on[a-z]+|src|srcset|action|http-equiv|xlink:href)\s*=|@import|url\(\s*[^#]|javascript:|data:|<\s*meta[^>]+http-equiv/i.test(h))throw Error('Recurso ativo ou externo no HTML público');
 const hrefs=[...h.matchAll(/\bhref\s*=\s*(['"])(.*?)\1/gi)].map(m=>m[2]);
 if([...h.matchAll(/\bhref\s*=/gi)].length!==hrefs.length||JSON.stringify(hrefs)!==JSON.stringify(['https://lusorae.pt/',...links])||[...h.matchAll(/<\s*link\b/gi)].length!==1)throw Error('Ligações públicas fora do conjunto permitido');
 return digest(bytes);
}
