// Traduz no próprio aparelho quando o navegador sabe; senão pede ao servidor, se houver IA ligada.
import { rpc } from '../api/backend';
import { LANGS, lang, t } from './i18n';
type Maker = { create(o: { sourceLanguage: string; targetLanguage: string }): Promise<{ translate(x: string): Promise<string> }> };
type Finder = { create(): Promise<{ detect(x: string): Promise<{ detectedLanguage: string }[]> }> };
const own = globalThis as unknown as { Translator?: Maker; LanguageDetector?: Finder };
export async function translate(text: string): Promise<string> {
  if (own.Translator && own.LanguageDetector) try { const from = (await (await own.LanguageDetector.create()).detect(text))[0]?.detectedLanguage; if (from?.startsWith(lang)) return t('Já está em {lang}.', { lang: LANGS[lang][0] }); if (from) return await (await own.Translator.create({ sourceLanguage: from, targetLanguage: lang })).translate(text); } catch { /* sem este par de línguas no aparelho */ }
  return (await rpc('assist', { do: 'traduzir', text, lang })).text;
}
