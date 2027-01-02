// TURN REST (coturn use-auth-secret): o segredo partilhado nunca sai do servidor.
// A única credencial entregue à pessoa autenticada tem validade limitada.
import { createHmac } from 'node:crypto';
import type { Methods } from '../core/auth';
export const TURN_TTL_SECONDS = 3600;
export interface TurnConfig { urls: string[]; sharedSecret: string }
const STUN = /^stuns?:(?:\[[a-f0-9:]+\]|[a-z0-9.-]+)(?::([0-9]{1,5}))?$/i;
const TURN = /^turns?:(?:\[[a-f0-9:]+\]|[a-z0-9.-]+)(?::([0-9]{1,5}))?(?:\?transport=(?:udp|tcp))?$/i;
const valid = (url: string, pattern: RegExp) => { const m = pattern.exec(url); return !!m && (!m[1] || Number(m[1]) >= 1 && Number(m[1]) <= 65535); };
/** Mesmo que alguma configuração antiga ainda traga TURN estático no campo ice, nunca o devolvemos. */
export function publicIce(input: Methods['ice']): Methods['ice'] {
  return input.flatMap(server => { const urls = (typeof server.urls === 'string' ? [server.urls] : server.urls).filter(url => valid(url, STUN)); return urls.length ? [{ urls: urls.length === 1 ? urls[0]! : urls }] : []; });
}
export function turnConfig(urls?: string, sharedSecret?: string): TurnConfig | undefined {
  if (!urls || !sharedSecret || Buffer.byteLength(sharedSecret, 'utf8') < 32) return undefined;
  const list = [...new Set(urls.split(',').map(s => s.trim()).filter(Boolean))];
  if (!list.length || list.length > 10 || list.some(url => !valid(url, TURN))) return undefined;
  return { urls: list, sharedSecret };
}
/** O coturn também responde a STUN: o endereço de cada pessoa não precisa de passar por mais ninguém. */
export function stunFrom(config: TurnConfig | undefined): Methods['ice'] {
  const own = config?.urls.find(u => u.startsWith('turn:'))?.replace(/^turn:/, 'stun:').replace(/\?.*$/, '');
  return own ? [{ urls: own }] : [];
}
export function sessionIce(publicServers: Methods['ice'], config: TurnConfig | undefined, authenticatedUser: string | undefined, now: number): Methods['ice'] {
  const ice = publicIce(publicServers);
  // Não há chave permanente nem TURN anónimo. A aplicação continua a poder usar STUN.
  if (!config || !authenticatedUser || Buffer.byteLength(config.sharedSecret, 'utf8') < 32 || !config.urls.length || config.urls.some(url => !valid(url, TURN))) return ice;
  const expires = Math.floor(now / 1000) + TURN_TTL_SECONDS;
  // Identificador opaco para permitir quotas no TURN sem revelar o ID de conta real.
  const opaque = createHmac('sha256', config.sharedSecret).update(`largo-turn:${authenticatedUser}`).digest('hex').slice(0, 24);
  const username = `${expires}:${opaque}`, credential = createHmac('sha1', config.sharedSecret).update(username).digest('base64');
  return [...ice, { urls: [...config.urls], username, credential }];
}
