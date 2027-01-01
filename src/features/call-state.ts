import { store } from '../lib/store';

export interface Joined { id: string; small: boolean; /** Chamada ou canal de voz: há um ecrã onde ver vídeos juntos. */ talk?: boolean }
/** A sala onde estou. Vive fora das páginas: continuo na chamada enquanto navego. */
export const joined = store<Joined | null>(null);
export const ringing = store<string | null>(null);
/** Pedido para começar ou entrar: o módulo das chamadas só é carregado nesta altura. */
export interface Wish { kind?: 'chamada' | 'sala' | 'direto' | 'voz'; room?: string; chat?: string; /** Código de uma chamada aberta por ligação. */ link?: string; group?: string; title?: string; video?: boolean; audience?: 'publico' | 'amigos' | 'grupo'; /** Falso: entra com isto desligado. */ mic?: boolean; cam?: boolean; /** Entra em pequeno, para se continuar a ver a página. */ small?: boolean; key: number }
export const wish = store<Wish | null>(null);
export const call = (w: Omit<Wish, 'key'>) => wish.set({ ...w, key: Date.now() });
