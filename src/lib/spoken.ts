// O motor manda, no mesmo campo, o que as pessoas escreveram e nomes seus, como «Fotografia». Só estes se traduzem.
import { t } from './i18n';

const NAMES = new Set('Mensagem apagada|Nova mensagem|Mensagem de voz|Recado em vídeo|Mensagem cifrada|Chamada|Localização|Autocolante|Sondagem|Publicação|Jogo|Chamada marcada|Fotografia|Vídeo|Áudio|Ficheiro|Fotografia para ver uma vez|Vídeo para ver uma vez|Voz para ouvir uma vez|Ficheiro para ver uma vez|Jogo do galo|Quatro em linha|Pedra, papel ou tesoura|Jogo da forca'.split('|'));
/** O resumo de uma mensagem: as palavras de uma pessoa ficam como estão. */
export const spoken = (s: string) => (NAMES.has(s) || s.startsWith('Chamada marcada: ') ? t(s) : s);
/** De que é um aviso: quase sempre o nome de um grupo ou de um encontro, que não se traduz. */
export const subject = (s: string) => (/^(numa história|publicação aprovada|nível \d+ em .+)$/s.test(s) ? t(s) : s);
