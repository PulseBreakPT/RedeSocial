import {workspaceKey} from './workspaceStorage';
// IndexedDB com o mínimo: abrir, ler tudo, ler um, escrever em lote.
const wait = <T>(r: IDBRequest<T>) => new Promise<T>((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
export type Idb = Awaited<ReturnType<typeof openIdb>>;
export async function openIdb(name: string, stores: string[], version = 1, review?:boolean) {
  const req = indexedDB.open(workspaceKey(name,review), version);
  req.onupgradeneeded = () => { for (const s of stores) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s); };
  const db = await wait(req);
  const run = (mode: IDBTransactionMode, store: string, fn: (s: IDBObjectStore) => void) => new Promise<void>((ok, no) => { const tx = db.transaction(store, mode); fn(tx.objectStore(store)); tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error); });
  return {
    get: <T>(store: string, key: string) => wait(db.transaction(store).objectStore(store).get(key)) as Promise<T | undefined>,
    async all<T>(store: string) { const s = db.transaction(store).objectStore(store); const [k, v] = await Promise.all([wait(s.getAllKeys()), wait(s.getAll())]); return k.map((key, i) => [String(key), v[i] as T] as const); },
    write: (store: string, list: [string, unknown][]) => run('readwrite', store, (s) => { for (const [k, v] of list) if (v === null) s.delete(k); else s.put(v, k); }),
    clear: (store: string) => run('readwrite', store, (s) => void s.clear()),
  };
}
