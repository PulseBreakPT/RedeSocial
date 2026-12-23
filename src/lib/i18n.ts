// As frases vivem no código em português e são a própria chave. As outras línguas chegam à parte, só para quem as usa.
export const LANGS = { pt: ['Português', 'pt-PT'], en: ['English', 'en-GB'], es: ['Español', 'es-ES'], fr: ['Français', 'fr-FR'] } as const;
export type Lang = keyof typeof LANGS;
const KEY = 'largo:lingua';
let dict: Record<string, string> = {};
const read = (): Lang => { try { const v = localStorage.getItem(KEY) ?? navigator.language.slice(0, 2); return v in LANGS ? v as Lang : 'pt'; } catch { return 'pt'; } };
export const lang: Lang = import.meta.env.MODE === 'test' ? 'pt' : read();
export const locale = LANGS[lang][1];
export async function loadLang() {
  document.documentElement.lang = locale;
  if (lang === 'pt') return;
  dict = (await (lang === 'en' ? import('../i18n/en') : lang === 'es' ? import('../i18n/es') : import('../i18n/fr')).catch(() => ({ default: {} }))).default;
}
/** Só vale na próxima abertura: trocar a língua recarrega a página. */
export function setLang(l: Lang) { try { localStorage.setItem(KEY, l); } catch { return; } location.reload(); }
export function t(s: string, p?: Record<string, string | number>): string {
  const r = dict[s] ?? s;
  return p ? r.replace(/\{(\w+)\}/g, (_, k: string) => String(p[k] ?? '')) : r;
}
