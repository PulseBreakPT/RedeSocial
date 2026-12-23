// Conversas secretas: cifra de ponta a ponta entre dois aparelhos (ECDH P-256, HKDF e AES-GCM).
// O servidor só vê chaves públicas e texto cifrado. A mesma chave serve a conversa toda: quem roubar um aparelho lê o que lá está.
const enc = new TextEncoder(), dec = new TextDecoder(), EC = { name: 'ECDH', namedCurve: 'P-256' };
export const b64 = (b: ArrayBuffer | Uint8Array) => { let s = ''; for (const k of new Uint8Array(b)) s += String.fromCharCode(k); return btoa(s); };
export const un64 = (s: string) => Uint8Array.from(atob(s), (k) => k.charCodeAt(0));
export interface Keys { pub: string; key: CryptoKey }
export async function makeKeys(keep = false): Promise<Keys & { jwk?: JsonWebKey }> { const k = await crypto.subtle.generateKey(EC, keep, ['deriveBits']); return { pub: b64(await crypto.subtle.exportKey('raw', k.publicKey)), key: k.privateKey, ...(keep && { jwk: await crypto.subtle.exportKey('jwk', k.privateKey) }) }; }
export const loadKeys = async (pub: string, jwk: JsonWebKey): Promise<Keys> => ({ pub, key: await crypto.subtle.importKey('jwk', jwk, EC, false, ['deriveBits']) });

async function shared(me: Keys, other: string, chat: string) {
  const bits = await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', un64(other), EC, false, []) }, me.key, 256), base = await crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode(chat), info: enc.encode('largo/secreta/1') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function seal(me: Keys, other: string, chat: string, body: unknown): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12)), aad = enc.encode(`${chat}|${me.pub}|${other}`), ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad }, await shared(me, other, chat), enc.encode(JSON.stringify(body)));
  return ['1', me.pub, other, b64(iv), b64(ct)].join('.');
}
/** Devolve o conteúdo e a chave de quem está do outro lado, para se confirmar que é a esperada. */
export async function unseal<T>(me: Keys, chat: string, cipher: string): Promise<{ body: T; peer: string }> {
  const [v, from = '', to = '', iv = '', ct = ''] = cipher.split('.'), peer = from === me.pub ? to : from; if (v !== '1' || (from !== me.pub && to !== me.pub)) throw new Error('outra chave');
  const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(iv), additionalData: enc.encode(`${chat}|${from}|${to}`) }, await shared(me, peer, chat), un64(ct)); return { body: JSON.parse(dec.decode(raw)) as T, peer };
}
/** Código de segurança: igual nos dois aparelhos se ninguém trocou as chaves pelo caminho. */
export async function safety(a: string, b: string) { const h = new Uint8Array(await crypto.subtle.digest('SHA-512', enc.encode([a, b].sort().join('|')))); return Array.from({ length: 12 }, (_, i) => String(((h[i * 5]! << 24 | h[i * 5 + 1]! << 16 | h[i * 5 + 2]! << 8 | h[i * 5 + 3]!) >>> 0) % 100_000).padStart(5, '0')); }

/** Um ficheiro cifrado com uma chave só dele, que segue dentro da mensagem. */
export async function lockFile(data: ArrayBuffer) { const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']), iv = crypto.getRandomValues(new Uint8Array(12)); return { data: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data), key: b64(await crypto.subtle.exportKey('raw', key)), iv: b64(iv) }; }
export const openFile = async (data: ArrayBuffer, key: string, iv: string) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(iv) }, await crypto.subtle.importKey('raw', un64(key), 'AES-GCM', false, ['decrypt']), data);
