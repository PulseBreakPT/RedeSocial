import { store } from '../../lib/store';

/** Em que conversa está aberta a procura. É um sinal à parte porque quem a pede (menu, detalhes, Ctrl+F) não é quem a mostra. */
export const procurar = store('');
/** Aqui não se procura: o que se escreve numa conversa secreta só existe neste aparelho, e a procura é feita no servidor. */
export const podeProcurar = (chat: { secret: boolean }) => !chat.secret;
