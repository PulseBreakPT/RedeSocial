// Traduz no dispositivo; a alternativa externa só usa um ID de publicação, autorizado novamente no servidor.
import { rpc } from '../api/backend';
import { t } from './i18n';

interface Pair { sourceLanguage: string; targetLanguage: string }
interface Local { Translator?: { availability(o: Pair): Promise<string>; create(o: Pair): Promise<{ translate(x: string): Promise<string> }> }; LanguageDetector?: { create(): Promise<{ detect(x: string): Promise<{ detectedLanguage: string; confidence: number }[]> }> } }
const local = () => globalThis as unknown as Local;
export const lang = () => document.documentElement.lang.slice(0, 2) || 'pt';
export async function translate(text: string, to = lang(), from?: string, post?: string): Promise<string> {
  const w = local(); let source = from;
  if (w.LanguageDetector) try { const [best] = await (await w.LanguageDetector.create()).detect(text); if (best && best.confidence > 0.5) source = best.detectedLanguage.slice(0, 2); } catch { /* segue com a língua que se sabia */ }
  if (source === to) throw new Error(t('Já está na tua língua.'));
  if (w.Translator && source) try { const pair = { sourceLanguage: source, targetLanguage: to }; if (await w.Translator.availability(pair) !== 'unavailable') return await (await w.Translator.create(pair)).translate(text); } catch { /* tenta-se no servidor */ }
  if (!post) throw new Error(t('A tradução local não está disponível neste dispositivo. O texto privado não será enviado a um serviço externo.'));
  return (await rpc('assist', { do: 'traduzir', post, lang: to })).text;
}
