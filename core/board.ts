// Regras dos tabuleiros. Sem estado nem dados: servem o motor e a interface.
import { fold } from './text';
import type { GameKind } from './types';

export const COLS = 7, ROWS = 6;
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
/** Todas as linhas de quatro casas do tabuleiro de sete por seis. */
const FOURS = Array.from({ length: COLS * ROWS }, (_, k) => k).flatMap((k) => { const c = k % COLS, r = Math.floor(k / COLS); return [[1, 0], [0, 1], [1, 1], [1, -1]].filter(([dc, dr]) => c + dc! * 3 < COLS && r + dr! * 3 < ROWS && r + dr! * 3 >= 0).map(([dc, dr]) => [0, 1, 2, 3].map((n) => (r + dr! * n) * COLS + c + dc! * n)); });
export const lineOf = (kind: GameKind, b: string) => (kind === 'galo' ? LINES : FOURS).find((l) => b[l[0]!] !== '.' && l.every((k) => b[k] === b[l[0]!]));
/** A casa onde a peça fica: no quatro em linha cai até à mais funda que estiver livre. */
export const landing = (kind: GameKind, b: string, move: number) => { if (kind === 'galo') return b[move] === '.' ? move : -1; if (move < 0 || move >= COLS) return -1; for (let r = ROWS - 1; r >= 0; r--) if (b[r * COLS + move] === '.') return r * COLS + move; return -1; };
export const LETTERS = 'abcdefghijklmnopqrstuvwxyz', LIVES = 6;
/** Forca: letras diferentes da palavra, sem acentos nem cedilhas. */
export const lettersOf = (word: string) => [...new Set([...fold(word)].filter((k) => LETTERS.includes(k)))];
export const missesOf = (word: string, said: string) => [...said].filter((k) => !lettersOf(word).includes(k)).join('');
/** A palavra com as letras já descobertas; as outras ficam em '_'. */
export const maskOf = (word: string, said: string) => [...word].map((k) => { const l = fold(k); return LETTERS.includes(l) && !said.includes(l) ? '_' : k; }).join('');
/** 0 pedra, 1 papel, 2 tesoura. Devolve quem ganha a ronda, ou -1 se empatarem. */
export const beats = (a: number, b: number) => (a === b ? -1 : (a - b + 3) % 3 === 1 ? 0 : 1);

/** Os jogos de mesa têm regras próprias, em `mesas.ts`. */
export const TABLES = ['sueca', 'domino', 'palavra', 'quem'] as const;
export const isTable = (k: string): k is (typeof TABLES)[number] => (TABLES as readonly string[]).includes(k);
