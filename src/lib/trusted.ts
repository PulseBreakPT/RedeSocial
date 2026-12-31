// O navegador recusa qualquer texto que alguém tente meter na página como HTML ou como programa (Trusted Types).
// Só passam estas duas coisas, ambas nossas: a moldura que já vinha no index.html e o ficheiro sw.js deste endereço.
interface Policy { createHTML(v: string): unknown; createScriptURL(v: string): unknown }
type Factory = { createPolicy(name: string, rules: { createHTML(v: string): string; createScriptURL(v: string): string }): Policy };
let policy: Policy | undefined;
const own = () => (policy ??= (globalThis as { trustedTypes?: Factory }).trustedTypes?.createPolicy('lusorae', {
  createHTML: (v) => { if (v !== frame) throw new TypeError('HTML recusado.'); return v; },
  createScriptURL: (v) => { if (new URL(v, location.href).href !== new URL(`${import.meta.env.BASE_URL}sw.js`, location.origin).href) throw new TypeError('Programa recusado.'); return v; },
}));
/** A moldura lida uma vez, antes de a aplicação a substituir. */
const frame = typeof document === 'undefined' ? undefined : document.querySelector('[data-abertura]')?.outerHTML;
export const ownHtml = (v: string) => (own()?.createHTML(v) ?? v) as string;
export const ownWorker = (v: string) => (own()?.createScriptURL(v) ?? v) as string;
