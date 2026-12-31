// Política de fronteira HTTP. Sem depender do browser para autenticar ou validar pedidos.
import type { IncomingMessage } from 'node:http';
import { isIP } from 'node:net';
import { Fault } from '../core/schema';
import type { Config } from './config';

export function canonicalOrigin(value: string) {
  const u = new URL(value);
  if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password || u.pathname !== '/' || u.search || u.hash) throw new Error('PUBLIC_URL/ALLOWED_ORIGINS têm de ser origens HTTP(S), sem caminho nem credenciais.');
  return u.origin;
}
export function assertWebConfig(cfg: Config) {
  const origin = canonicalOrigin(cfg.url); cfg.extraOrigins.forEach(canonicalOrigin); if(cfg.trustedProxyIPs.some(ip=>!ipAddress(ip)))throw new Error('TRUST_PROXY_IPS contém um endereço inválido.');
  if (!Number.isSafeInteger(cfg.maxUpload) || cfg.maxUpload < 1 || cfg.maxUpload > 512 * 1024 * 1024 || !Number.isSafeInteger(cfg.quota) || cfg.quota < cfg.maxUpload) throw new Error('Limites de ficheiros inválidos.');
  // O Node serve HTTP a um proxy TLS. Em produção só é aceitável atrás de um proxy privado/confiável.
  if (cfg.production && (!origin.startsWith('https://') || !cfg.trustProxy || !cfg.limits || cfg.allowFirstAdmin || cfg.extraOrigins.some(o => !canonicalOrigin(o).startsWith('https://')))) throw new Error('Em produção é obrigatório PUBLIC_URL=https://…, proxy TLS confiável, limites ativos e administrador verificado.');
  return origin;
}
const last = (v: string | string[] | undefined) => typeof v === 'string' ? v.split(',').at(-1)?.trim() : undefined;
/** Canonicalização binária textual, incluindo IPv4-mapped em ambas as notações. */
export function ipAddress(input: string): { version: 4 | 6; words: number[] } | undefined {
  const value = input.split('%')[0]!, family = isIP(value);
  if (family === 4) return {version:4,words:value.split('.').map(Number)};
  if (family !== 6) return;
  const v=value.replace(/(^|:)(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/,(_m,colon:string,ip:string)=>{const a=ip.split('.').map(Number);return `${colon}${(a[0]!<<8|a[1]!).toString(16)}:${(a[2]!<<8|a[3]!).toString(16)}`;});
  const split=v.split('::'), groups=(part:string)=>part?part.split(':').map(n=>parseInt(n,16)):[], left=groups(split[0]!),right=groups(split[1]??''), words=split.length===2?[...left,...Array<number>(8-left.length-right.length).fill(0),...right]:left;
  if(words.length!==8)return;
  if(words.slice(0,5).every(n=>n===0)&&words[5]===0xffff)return {version:4,words:[words[6]!>>8,words[6]!&255,words[7]!>>8,words[7]!&255]};
  return {version:6,words};
}
const asKey=(ip:NonNullable<ReturnType<typeof ipAddress>>)=>ip.version===4?ip.words.join('.'):ip.words.map(x=>x.toString(16).padStart(4,'0')).join(':');
/** /64 impede que a simples rotação de endereços de privacidade IPv6 contorne os limites. */
export function rateIP(value: string) { const ip=ipAddress(value);return !ip?'desconhecido':ip.version===4?asKey(ip):`${ip.words.slice(0,4).map(n=>n.toString(16)).join(':')}::/64`; }
function trustedProxy(q:IncomingMessage,cfg:Pick<Config,'trustProxy'|'trustedProxyIPs'|'proxyPrivate'>) {
  const ip=ipAddress(q.socket.remoteAddress??'');if(!cfg.trustProxy||!ip)return false;
  if(cfg.trustedProxyIPs.length)return cfg.trustedProxyIPs.some(value=>{const trusted=ipAddress(value);return !!trusted&&asKey(trusted)===asKey(ip);});
  if(ip.version===4){const [a,b]=ip.words;return a===127||cfg.proxyPrivate&&(a===10||a===192&&b===168||a===172&&b!>=16&&b!<=31);}
  return asKey(ip)==='0000:0000:0000:0000:0000:0000:0000:0001'||cfg.proxyPrivate&&((ip.words[0]!&0xfe00)===0xfc00);
}
export const secureTransport = (q: IncomingMessage, cfg:Pick<Config,'trustProxy'|'trustedProxyIPs'|'proxyPrivate'>) => Boolean((q.socket as { encrypted?: boolean }).encrypted || (trustedProxy(q,cfg) && last(q.headers['x-forwarded-proto']) === 'https'));
export function clientIP(q: IncomingMessage, cfg:Pick<Config,'trustProxy'|'trustedProxyIPs'|'proxyPrivate'>) { const ip=trustedProxy(q,cfg)?last(q.headers['x-forwarded-for']):undefined;return rateIP(ip&&ipAddress(ip)?ip:q.socket.remoteAddress??''); }
export function requestTarget(raw: string | undefined, origin: string) {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('#') || /[\\\u0000-\u0020\u007f]/.test(raw) || raw.length > 8192) throw new Fault('Endereço inválido.');
  try {
    // O proxy, os registos, os limites e a API devem reconhecer a mesma rota.
    // Verifica antes de URL normalizar segmentos `..`; não admite separadores codificados.
    const wirePath=raw.split('?')[0]!;
    if (/%2f|%5c/i.test(wirePath) || decodeURIComponent(wirePath).split('/').some(s=>s==='.'||s==='..')) throw new Error();
    const url = new URL(raw, origin), path = decodeURIComponent(url.pathname); if (url.origin !== origin || /[\\\u0000-\u001f\u007f]/.test(path)) throw new Error(); return { url, path }; } catch { throw new Fault('Endereço inválido.'); }
}
export const jsonContent = (q: IncomingMessage) => /^application\/json(?:\s*;\s*charset\s*=\s*"?utf-8"?)?\s*$/i.test(String(q.headers['content-type'] ?? ''));
export const formContent = (q: IncomingMessage) => /^application\/x-www-form-urlencoded(?:\s*;\s*charset\s*=\s*"?utf-8"?)?\s*$/i.test(String(q.headers['content-type'] ?? ''));

// Limite de janela fixa por chave e política. O mapa nunca é limpo por um atacante
// que produza muitas identidades, e os contadores não guardam listas de pedidos.
export function rateLimiter(enabled: boolean, maximumKeys = 50_000, now = Date.now) {
  const map = new Map<string, { count: number; until: number }>(); let nextSweep = 0;
  /** `back` devolve uma tentativa que afinal estava certa: assim o limite conta só palpites falhados. */
  return (key: string, max: number, per: number, back = false) => {
    if (!enabled) return;
    const t = now(); if (nextSweep <= t) { for (const [k,v] of map) if (v.until <= t) map.delete(k); nextSweep = t + 60_000; }
    const k = `${max}:${per}:${key}`; let row = map.get(k);
    if (back) { if (row && row.until > t && row.count > 0) row.count--; return; }
    if (!row || row.until <= t) {
      if (!row && map.size >= maximumKeys) throw new Fault('O serviço está bastante ocupado. Tenta novamente mais tarde.', 'limite');
      row = { count: 0, until: t + per }; map.set(k,row);
    }
    if (row.count >= max) throw new Fault('Foram muitas tentativas seguidas. Espera um bocadinho e tenta outra vez.', 'limite');
    row.count++;
  };
}

// Apenas os artefactos esperados da build; nada de fontes, mapas, ficheiros .env,
// .git, bases de dados, backups, diretórios privados ou ligações simbólicas.
const roots = new Set(['index.html','404.html','privacidade.html','apagar-conta.html','termos.html','regras.html','cookies.html','ajuda.html','contactos.html','sobre.html','denunciar.html','acessibilidade.html','direitos-de-autor.html','aviso-legal.html','licencas.html','robots.txt','sitemap.xml','ficheiros.json','manifest.webmanifest','favicon.svg','favicon.ico','favicon-16.png','favicon-32.png','favicon-48.png','favicon-96.png','apple-touch-icon-152.png','apple-touch-icon-167.png','lusorae-1200x630.png','apple-touch-icon.png','badge.png','lusorae-partilha.jpg','lusorae-resumo.png','icon-192.png','icon-512.png','icon-mask.png','sw.js','arranque.js']);
export const publicArtifact = (path: string) => roots.has(path) || /^(?:assets\/[A-Za-z0-9_-][A-Za-z0-9_.-]*\.(?:js|css|woff2|png|jpe?g|webp|avif|svg|wasm)|fonts\/[A-Za-z0-9_-][A-Za-z0-9_.-]*\.(?:woff2|txt))$/.test(path) && !path.includes('..');
export const privatePath = (path: string) => path.split('/').some(s => s.startsWith('.')) || /^\/(?:node_modules|server|core|src|dados|backups?|secrets?)(?:\/|$)/i.test(path) || /^\/(?:assets\/|fonts\/)?[^/]+\.(?:map|env|sqlite3?|db|sql|pem|key|bak|ts|tsx|log)$/i.test(path);
