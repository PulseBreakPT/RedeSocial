// Regras de dados que várias partes do motor partilham. Não chama ninguém do motor, para estar sempre pronta antes de quem a usa.
import { int, list, obj, one, text } from './schema';
import { WORD_STYLES } from './types';

export const gifIn = obj({ lines: list(text(40, 1), 4, 1), tone: int(0, 5), style: one(...WORD_STYLES) });
