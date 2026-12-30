// O site fala sempre com esta interface. Há duas realizações: o servidor (VITE_API=1) e, sem servidor,
// a demonstração, que corre o mesmo motor dentro do navegador. A que não se usa não entra na compilação.
import { clearPrivateBrowserState } from '../lib/privateBrowser';
import type { AuthIn, AuthName, AuthOut } from '../../core/auth';
import type { In, Live, MediaRow, OpName, Out } from '../../core/index';

export interface UploadInfo { name?: string; w?: number; h?: number; dur?: number; ai?: boolean; asFile?: boolean; onProgress?: (part: number) => void }
export interface Backend {
  rpc(name: string, input?: unknown): Promise<unknown>;
  auth(name: string, input?: unknown): Promise<unknown>;
  upload(file: Blob, info: UploadInfo): Promise<MediaRow>;
  /** Endereço de um ficheiro. Na demonstração vem da base de dados do navegador, por isso pode demorar. */
  url(id: string): string | Promise<string | undefined>;
  /** O mesmo, para quem chega sem conta por uma ligação que o autor abriu. */
  peekUrl(id: string, token: string): string | undefined | Promise<string | undefined>;
  listen(on: (e: Live) => void, connected: (yes: boolean) => void): () => void;
}
export const DEMO = !import.meta.env.VITE_API;
let real: Backend;
export async function connect() { real = import.meta.env.VITE_API ? (await import('./remote')).remote() : await (await import('./demo')).demo(); return real; }
export const backend = () => real;

type Args<I> = I extends void ? [] : undefined extends I ? [I?] : [I];
/** O que cria coisas leva uma chave. O mesmo pedido, por dois toques ou por a rede cair antes da resposta, leva a mesma e não se repete. */
const keys = new Map<string, string>();
async function once(name: string, input: object) {
  const same = name + JSON.stringify(input), key = keys.get(same) ?? crypto.randomUUID(); keys.set(same, key);
  try { const out = await real.rpc(name, { ...input, key }); keys.delete(same); return out; } catch (e) { if (!(e as { offline?: boolean }).offline) keys.delete(same); throw e; }
}
export const rpc = <K extends OpName>(name: K, ...input: Args<In<K>>) => (/^(publish|createGroup|saveEvent)$/.test(name) ? once(name, input[0] as object) : real.rpc(name, input[0])) as Promise<Out<K>>;
const SESSION_CHANGES = new Set<string>(['register','login','second','loginCode','reset','passkeyLogin','switchTo','logout','deleteAccount']);
let knownAccount: string | undefined, accountKnown = false;
export const auth = async <K extends AuthName>(name: K, ...input: Args<AuthIn<K>>) => {
  const result = await real.auth(name, input[0]) as AuthOut<K>;
  const r = result as { ok?: boolean; me?: string; user?: string };
  if (name === 'state') { if (accountKnown && knownAccount !== r.me) { clearPrivateBrowserState(); keys.clear(); } knownAccount = r.me; accountKnown = true; }
  else if (r?.ok && SESSION_CHANGES.has(name)) { clearPrivateBrowserState(); keys.clear(); accountKnown = false; }
  return result;
};
export type { AuthIn, AuthOut, In, Live, MediaRow, OpName, Out };
