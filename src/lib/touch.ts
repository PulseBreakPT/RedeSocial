// O que se sente nos dedos. Cada gesto tem um toque próprio, sempre o mesmo em todo o site.
import { motor } from './motor';
import { getPrefs } from './prefs';

const PULSE = { /** Uma casa que passa: régua, roda, ordem. */ passo: 5, /** Escolher ou marcar. */ toque: 8, /** Passar o ponto a partir do qual largar faz alguma coisa. */ limite: 10, /** Pegar em algo, ou manter o dedo. */ agarra: 14, certo: [8, 40, 12], erro: [18, 50, 18], chamada: [300, 200, 300] } as const;
export type Touch = keyof typeof PULSE;
export const feel = (kind: Touch) => { motor.sound?.(kind); if (getPrefs().feel) { const p = PULSE[kind]; navigator.vibrate?.(typeof p === 'number' ? p : [...p]); } };
