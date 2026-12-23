// A chave privada deste aparelho nasce aqui, não se pode exportar e nunca sai do navegador.
import { useEffect, useState } from 'react';
import { lockFile, makeKeys, openFile, safety, seal, unseal, type Keys } from '../../core/secret';
import type { Chat, MediaUse } from '../../core/types';
import { backend, rpc } from '../api/backend';
import { useMe } from '../api/queries';
import { openIdb, type Idb } from './idb';
import { send } from './media';

export interface SecretFile { id: string; key: string; iv: string; mime: string; kind: MediaUse['kind']; name: string; size: number; dur?: number }
export interface SecretBody { text?: string; file?: SecretFile }
interface Trust { seen: string[]; ok?: string }
let box: Promise<Idb | undefined> | undefined; const memory = new Map<string, unknown>();
const vault = () => (box ??= typeof indexedDB === 'undefined' ? Promise.resolve(undefined) : openIdb('largo-cofre', ['chaves', 'confianca']).catch(() => undefined));
const get = async <T>(s: string, k: string) => (memory.get(`${s}/${k}`) ?? await (await vault())?.get<T>(s, k)) as T | undefined;
const put = async (s: string, k: string, v: unknown) => { memory.set(`${s}/${k}`, v); await (await vault())?.write(s, [[k, v]]).catch(() => {}); };
const making = new Map<string, Promise<Keys>>();
export function deviceKeys(user: string) { let p = making.get(user); if (!p) making.set(user, p = (async () => { const old = await get<Keys>('chaves', user); if (old) return old; const k = await makeKeys(); await put('chaves', user, k); return k; })()); return p; }

export interface Secret { keys?: Keys; peer?: string; elsewhere: boolean; code?: string[]; checked: boolean; changed: boolean; known: string[]; useHere(): void; check(on: boolean): void }
export function useSecret(chat: Chat | undefined): Secret | undefined {
  const me = useMe(), on = !!chat?.secret, id = chat?.id ?? '', mine = chat?.keys?.[me.id], other = chat?.people[0]?.id, peer = other ? chat?.keys?.[other] : undefined;
  const [keys, setKeys] = useState<Keys>(), [trust, setTrust] = useState<Trust>({ seen: [] }), [code, setCode] = useState<string[]>();
  useEffect(() => { if (!on) return; let live = true; void deviceKeys(me.id).then((k) => { if (!live) return; setKeys(k); if (!mine) void rpc('putKey', { id, key: k.pub }).catch(() => {}); }); return () => { live = false; }; }, [on, id, me.id, !mine]);
  useEffect(() => { if (!on || !peer || !keys) return; let live = true; void (async () => { const name = `${me.id}:${id}`, old = await get<Trust>('confianca', name) ?? { seen: [] }, now = old.seen.includes(peer) ? old : { ...old, seen: [...old.seen, peer] }; if (now !== old) await put('confianca', name, now); const c = await safety(keys.pub, peer); if (live) { setTrust(now); setCode(c); } })(); return () => { live = false; }; }, [on, id, me.id, peer, keys]);
  if (!on) return;
  return { ...(keys && { keys }), ...(peer && { peer }), ...(code && { code }), elsewhere: !!keys && !!mine && mine !== keys.pub, known: trust.seen, checked: !!peer && trust.ok === peer, changed: !!trust.ok && !!peer && trust.ok !== peer, useHere: () => { if (keys) void rpc('putKey', { id, key: keys.pub }); }, check: (yes) => { const { ok: _o, ...rest } = trust, now = yes && peer ? { ...rest, ok: peer } : rest; setTrust(now); void put('confianca', `${me.id}:${id}`, now); } };
}
export const sealFor = (s: Secret, chat: string, body: SecretBody) => { if (!s.keys || !s.peer) throw new Error('Espera que a outra pessoa abra a conversa no aparelho dela.'); return seal(s.keys, s.peer, chat, body); };

const opened = new Map<string, SecretBody>();
/** Texto de uma mensagem cifrada: `undefined` enquanto abre, `null` se foi cifrada para outra chave. */
export function useUnsealed(s: Secret | undefined, chat: string, cipher: string): { body: SecretBody | null | undefined; odd: boolean } {
  const [got, setGot] = useState<{ of: string; body: SecretBody | null; peer?: string }>(), keys = s?.keys;
  useEffect(() => { if (!keys) return; let live = true; void unseal<SecretBody>(keys, chat, cipher).then(({ body, peer }) => { opened.set(cipher, body); if (live) setGot({ of: cipher, body, peer }); }, () => { if (live) setGot({ of: cipher, body: null }); }); return () => { live = false; }; }, [keys, chat, cipher]);
  const now = got?.of === cipher ? got : undefined; return { body: now ? now.body : opened.get(cipher), odd: !!now?.peer && !!s?.known.length && !s.known.includes(now.peer) };
}
export async function sendSecretFile(file: File, dur?: number): Promise<SecretFile> { const { data, key, iv } = await lockFile(await file.arrayBuffer()), row = await send(new File([data], 'cifrado.bin', { type: 'application/octet-stream' }), { asFile: true }), k = file.type.split('/')[0]; return { id: row.id, key, iv, mime: file.type, kind: k === 'image' ? 'foto' : k === 'video' ? 'video' : k === 'audio' ? 'audio' : 'ficheiro', name: file.name, size: file.size, ...(dur && { dur }) }; }
const files = new Map<string, Promise<string>>();
// Uma página HTML ou SVG aberta deste endereço correria como se fosse do site: só passam tipos que não executam nada.
const SAFE = /^(image\/(jpeg|png|webp|gif|avif)|video\/(mp4|webm|quicktime)|audio\/[\w.+-]+)$/;
export function useSecretFile(f: SecretFile): MediaUse | undefined | null {
  const [url, setUrl] = useState<string | null>();
  useEffect(() => { let live = true, p = files.get(f.id); if (!p) files.set(f.id, p = (async () => { const at = await backend().url(f.id); if (!at) throw new Error('sem ficheiro'); const r = await fetch(at); if (!r.ok) throw new Error('sem ficheiro'); return URL.createObjectURL(new Blob([await openFile(await r.arrayBuffer(), f.key, f.iv)], { type: SAFE.test(f.mime) ? f.mime : 'application/octet-stream' })); })()); p.then((u) => { if (live) setUrl(u); }, () => { files.delete(f.id); if (live) setUrl(null); }); return () => { live = false; }; }, [f.id, f.key, f.iv, f.mime]);
  return url ? { id: url, kind: f.kind, name: f.name, size: f.size, ...(f.dur && { dur: f.dur }) } : url === null ? null : undefined;
}
