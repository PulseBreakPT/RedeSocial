// O comprimento sozinho não chega: «lusorae123456789» tem 16 caracteres e adivinha-se à primeira.
// Tira-se o que qualquer atacante tenta (o nome da conta, palavras batidas, anos e sequências) e vê-se o que sobra.
import { fold } from './text';

const WORDS = ['palavrapasse', 'palavra', 'passe', 'password', 'senha', 'lusorae', 'portugal', 'portuguesa', 'portugues', 'benfica', 'sporting', 'fcporto', 'porto', 'lisboa', 'administrador', 'administrator', 'admin', 'welcome', 'bemvindo', 'letmein', 'iloveyou', 'adorote', 'amote', 'football', 'futebol', 'princesa', 'dragon', 'monkey', 'minha', 'conta', 'login'].sort((a, b) => b.length - a.length);
const ROWS = ['0123456789', '1234567890', 'abcdefghijklmnopqrstuvwxyz', 'qwertyuiop', 'asdfghjklc', 'zxcvbnm', '1qaz2wsx3edc4rfv5tgb', '1q2w3e4r5t6y7u8i9o0p', 'q1w2e3r4t5y6u7i8o9p0'].flatMap((r) => [r, [...r].reverse().join('')]);
/** Letras trocadas por números e sinais. Um atacante também as troca. */
const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's', '!': 'i' };
const plain = (s: string) => s.replace(/[^\p{L}\p{N}]/gu, '');

/** Tira as sequências de teclado, do alfabeto e de números com quatro ou mais caracteres. */
function dropRuns(s: string) {
  let out = '';
  for (let i = 0; i < s.length;) {
    let best = 0;
    for (const r of ROWS) { let n = 4; if (!r.includes(s.slice(i, i + n)) || i + n > s.length) continue; while (i + n < s.length && r.includes(s.slice(i, i + n + 1))) n++; best = Math.max(best, n); }
    if (best) i += best; else out += s[i++];
  }
  return out;
}
const strip = (s: string, words: string[]) => dropRuns(words.reduce((v, w) => v.split(w).join(''), s)).replace(/(?:19|20)\d\d/g, '').replace(/(.)\1{2,}/gu, '$1');

/** Verdade quando, tirado o óbvio, sobram menos de quatro caracteres diferentes. */
export function guessable(password: string, handle = '') {
  const low = fold(password.normalize('NFKC')).toLowerCase(), own = plain(fold(handle).toLowerCase()), words = own.length >= 3 ? [own, ...WORDS] : WORDS;
  // O mesmo pedaço repetido vale pelo pedaço, não pelo comprimento.
  const unit = /^(.{1,7}?)\1+$/u.exec(low); if (unit) return true;
  // As sequências saem antes de se desfazerem as trocas: senão «12345» virava letras e escapava.
  const swapped = [...dropRuns(low)].map((c) => LEET[c] ?? c).join('');
  return [plain(low), plain(swapped)].some((v) => new Set(strip(v, words)).size < 4);
}
