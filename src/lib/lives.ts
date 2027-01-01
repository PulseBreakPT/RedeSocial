import { store } from './store';
/** Quem está em direto neste instante e em que sala. Chega de um só pedido e vê-se na cara da pessoa, onde quer que ela apareça. */
export const lives = store<Record<string, string>>({});
