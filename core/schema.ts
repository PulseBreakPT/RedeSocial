// Validação mínima. Tudo o que chega ao motor passa por aqui, venha do navegador ou da rede.
export class Fault extends Error {
  constructor(message: string, readonly code: 'invalido' | 'entrar' | 'proibido' | 'nada' | 'limite' | 'conflito' = 'invalido') { super(message); this.name = 'Fault'; }
}
export type Check<T> = (v: unknown, name: string) => T;
type Shape = Record<string, Check<unknown>>;
type OptionalKeys<S extends Shape> = { [K in keyof S]: undefined extends ReturnType<S[K]> ? K : never }[keyof S];
export type Infer<S extends Shape> = { [K in Exclude<keyof S, OptionalKeys<S>>]: ReturnType<S[K]> } & { [K in OptionalKeys<S>]?: ReturnType<S[K]> };

/** O nome que as pessoas conhecem. Os de dentro, em inglês, nunca se mostram a quem preenche um formulário. */
const SAID: Record<string, string> = { name: 'nome', handle: 'nome de utilizador', birth: 'data de nascimento', contact: 'email ou telemóvel', password: 'palavra-passe', city: 'terra', bio: 'sobre ti', work: 'trabalho', title: 'título', text: 'texto', about: 'descrição', place: 'sítio' };
const bad = (name: string, why: string): never => { throw Object.assign(new Fault(`Campo «${SAID[name] ?? name}» ${why}.`), { campo: name }); };

export const text = (max: number, min = 0): Check<string> => (v, n) => {
  if (typeof v !== 'string') return bad(n, 'em falta');
  const s = v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g, '').trim();
  if (s.length < min) return bad(n, min === 1 ? 'em falta' : `precisa de pelo menos ${min} caracteres`);
  return s.length > max ? bad(n, `tem mais de ${max} caracteres`) : s;
};
/** Conteúdo cifrado ou binário em texto: não se mexe. */
export const raw = (max: number): Check<string> => (v, n) => (typeof v === 'string' && v.length <= max ? v : bad(n, 'inválido'));
export const id: Check<string> = (v, n) => (typeof v === 'string' && /^[\w.:>~-]{1,160}$/.test(v) ? v : bad(n, 'inválido'));
export const int = (min: number, max: number): Check<number> => (v, n) => (Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? v as number : bad(n, `tem de estar entre ${min} e ${max}`));
export const num = (min: number, max: number): Check<number> => (v, n) => (typeof v === 'number' && v >= min && v <= max ? v : bad(n, 'inválido'));
export const bool: Check<boolean> = (v, n) => (typeof v === 'boolean' ? v : bad(n, 'inválido'));
export const one = <const T extends string>(...all: T[]): Check<T> => (v, n) => (all.includes(v as T) ? v as T : bad(n, 'inválido'));
/** Uma regra que ainda não existe quando é usada só se notava a meio de um pedido. Assim nota-se logo ao arrancar. */
const here = <C,>(c: C): C => { if (typeof c !== 'function') throw new TypeError('Falta uma regra: há ficheiros a chamarem-se em círculo.'); return c; };
export const opt = <T>(c: Check<T>): Check<T | undefined> => here(c) && ((v, n) => (v === undefined || v === null ? undefined : c(v, n)));
export const list = <T>(c: Check<T>, max: number, min = 0): Check<T[]> => (v, n) => {
  if (!Array.isArray(v)) return bad(n, 'inválido');
  if (v.length > max) return bad(n, `tem mais de ${max} elementos`);
  return v.length < min ? bad(n, `precisa de pelo menos ${min}`) : v.map((x, i) => c(x, `${n} ${i + 1}`));
};
export const obj = <S extends Shape>(shape: S): Check<Infer<S>> => (v, n) => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return bad(n, 'inválido');
  const out: Record<string, unknown> = {};
  for (const k in shape) { const r = shape[k]!((v as Record<string, unknown>)[k], k); if (r !== undefined) out[k] = r; }
  return out as Infer<S>;
};
export const color: Check<string> = (v, n) => (typeof v === 'string' && /^#[0-9a-f]{6}$/.test(v) ? v : bad(n, 'tem de ser uma cor'));
export const none: Check<void> = () => undefined;
export const url: Check<string> = (v, n) => {
  try { const u = new URL(String(v)); if (/^https?:$/.test(u.protocol) && u.href.length < 600) return u.href; } catch { /* cai no erro */ }
  return bad(n, 'tem de ser um endereço que comece por https://');
};
