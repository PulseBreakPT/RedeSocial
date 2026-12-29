// Traduz exclusivamente no dispositivo; nenhuma alternativa pode expedir texto para outro serviço.
import { t } from './i18n';

interface Pair { sourceLanguage: string; targetLanguage: string }
interface AbortOptions { signal: AbortSignal }
interface LocalHandle { destroy?(): void }
interface TranslatorHandle extends LocalHandle { translate(x: string, o: AbortOptions): Promise<string> }
interface DetectorHandle extends LocalHandle { detect(x: string, o: AbortOptions): Promise<{ detectedLanguage: string; confidence: number }[]> }
interface Local {
  Translator?: { availability(o: Pair): Promise<string>; create(o: Pair & AbortOptions): Promise<TranslatorHandle> };
  LanguageDetector?: { create(o: AbortOptions): Promise<DetectorHandle> };
}
const local = () => globalThis as unknown as Local;
export const lang = () => document.documentElement.lang.slice(0, 2) || 'pt';

const DETECTION_BUDGET = 3000;
const TRANSLATION_BUDGET = 12000;

// Um prazo por fase, incluindo availability e criação. A corrida também protege a UI
// contra implementações que não respeitam o AbortSignal.
async function within<T>(ms: number, run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout>;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error('Local translation deadline exceeded'));
    }, ms);
  });
  try { return await Promise.race([run(controller.signal), deadline]); }
  finally { clearTimeout(timer!); }
}

// Cada chamada possui o seu próprio modelo. Libertá-lo também se a criação terminar
// tarde ou uma operação ficar pendente apesar do cancelamento.
async function withModel<H extends LocalHandle, T>(
  signal: AbortSignal, open: () => Promise<H>, run: (model: H) => Promise<T>,
): Promise<T> {
  let model: H | undefined;
  let closed = false;
  const close = () => {
    if (!model || closed) return;
    closed = true;
    try { model.destroy?.(); } catch { /* a libertação não altera o resultado */ }
  };
  signal.addEventListener('abort', close, { once: true });
  try {
    signal.throwIfAborted();
    model = await open();
    signal.throwIfAborted();
    return await run(model);
  } finally {
    signal.removeEventListener('abort', close);
    close();
  }
}

export async function translate(text: string, to = lang(), from?: string, _post?: string): Promise<string> {
  const w = local(); let source = from;
  const detector = w.LanguageDetector;
  if (detector) try {
    source = await within(DETECTION_BUDGET, signal => withModel(
      signal, () => detector.create({ signal }), async model => {
        const [best] = await model.detect(text, { signal });
        return best && best.confidence > 0.5 ? best.detectedLanguage.slice(0, 2) : source;
      },
    ));
  } catch { /* segue com a língua que se sabia */ }
  if (source === to) throw new Error(t('Já está na tua língua.'));
  const translator = w.Translator;
  if (translator && source) try {
    const pair = { sourceLanguage: source, targetLanguage: to };
    return await within(TRANSLATION_BUDGET, async signal => {
      const availability = await translator.availability(pair);
      signal.throwIfAborted();
      if (availability === 'unavailable') throw new Error('Local translator unavailable');
      return withModel(signal, () => translator.create({ ...pair, signal }), model => model.translate(text, { signal }));
    });
  } catch { /* não enviar o conteúdo para outro serviço */ }
  throw new Error(t('A tradução local não está disponível neste dispositivo. Nenhum texto será enviado a um serviço externo.'));
}
