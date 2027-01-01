import { localState } from './workspaceStorage';
// O volume que dei a cada pessoa nas chamadas. Fica só neste aparelho: ninguém sabe que baixei o som a alguém.
import { store } from './store';

const KEY = 'largo:volumes', MAX = 60, place = () => (import.meta.env.VITE_REVIEW_PREFIX === '1' ? localState() : localStorage);
/** De 0 a 100, por pessoa. Quem não está aqui ouve-se a 100. */
export const voices = store<Record<string, number>>((() => { try { return Object.fromEntries(Object.entries(JSON.parse(place().getItem(KEY) ?? '{}') as object).filter(([, v]) => typeof v === 'number' && v >= 0 && v < 100)) as Record<string, number>; } catch { return {}; } })());
export function setVoice(who: string, loud: number) {
  const { [who]: _old, ...rest } = voices.get(), next = loud >= 100 ? rest : Object.fromEntries([...Object.entries(rest), [who, Math.max(0, Math.round(loud))]].slice(-MAX)) as Record<string, number>;
  voices.set(next); try { place().setItem(KEY, JSON.stringify(next)); } catch { /* só nesta visita */ }
}
/** No iPhone o volume é só o do aparelho: lá, dá para calar uma pessoa, mas não para a baixar. */
export const canSoften = () => { const a = document.createElement('audio'); a.volume = 0.5; return a.volume === 0.5; };
