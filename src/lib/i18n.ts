// As frases vivem no código em português e são a própria chave. As outras línguas chegam à parte, só para quem as usa.
export const LANGS = { pt: ['Português', 'pt-PT'], en: ['English', 'en-GB'], es: ['Español', 'es-ES'], fr: ['Français', 'fr-FR'] } as const;
export type Lang = keyof typeof LANGS;
const KEY = 'largo:lingua';
let dict: Record<string, string> = Object.create(null), models: [RegExp, string][] = [];
const read = (): Lang => { try { const v = localStorage.getItem(KEY) ?? 'pt'; return v in LANGS ? v as Lang : 'pt'; } catch { return 'pt'; } };
export const lang: Lang = import.meta.env.MODE === 'test' ? 'pt' : read();
export const locale = LANGS[lang][1];
/** «Tens mais {n} minutos.» passa a uma expressão que reconhece «Tens mais 15 minutos.» e guarda o 15. */
export const moulds = (d: Record<string, string>) => Object.entries(d).map(([k, v]): [RegExp, string] => [new RegExp(`^${k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(\w+)\}/g, (_, g: string) => `(?<${g}>${/^[nm]$/.test(g) ? '\\d+' : '.+?'})`)}$`, 's'), v]);
export async function loadLang() {
  document.documentElement.lang = locale;
  if (lang === 'pt') return;
  const parts = Object.entries(import.meta.glob<Record<string, string>>('../i18n/*/*.ts', { import: 'default' })).filter(([p]) => p.includes(`/${lang}/`));
  // Se uma parte falhar, as frases dela ficam em português: é melhor do que a página não abrir.
  const got = await Promise.all(parts.map(async ([p, load]): Promise<[string, Record<string, string>]> => [p, await load().catch(() => ({}))]));
  for (const [p, d] of got) if (p.includes('modelos')) models = moulds(d); else Object.assign(dict, d);
}
/** Só vale na próxima abertura: trocar a língua recarrega a página. */
export function setLang(l: Lang) { try { localStorage.setItem(KEY, l); } catch { return; } location.reload(); }
const fill = (s: string, p: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(p[k] ?? ''));
/** O que vem do motor já montado, como «Tens mais 15 minutos.»: descobre o molde e volta a montá-lo na outra língua. */
function guess(s: string) {
  for (const [re, out] of models) { const g = re.exec(s)?.groups; if (g) return fill(out, { ...g, ...(g['frase'] && { frase: t(g['frase']) }) }); }
  return s;
}
export function t(s: string, p?: Record<string, string | number>): string {
  const r = dict[s] ?? (models.length && !p ? guess(s) : s);
  return p ? fill(r, p) : r;
}
