import {localState} from './workspaceStorage';
// Preferências deste aparelho: aspeto, leitura e o que aparece na coluna da direita.
import * as stylex from '@stylexjs/stylex';
import { useSyncExternalStore } from 'react';
import { contrast } from '../theme/themes';
import { c } from '../theme/tokens.stylex';
import { motor } from './motor';

/** O Misto é o único tema à vista. O claro e o escuro ficam guardados: com `true` voltam às Definições, ao menu e aos atalhos. */
export const MORE_TONES: boolean = false;
/** Misto: moldura escura em cima e ao lado, folha e separador atual em branco. */
export type Tone = 'light' | 'misto' | 'dark';
export type ThemeChoice = Tone | 'auto' | 'noite';
export const CARDS = ['pedidos', 'contactos', 'aniversarios', 'eventos', 'tendencias', 'grupos', 'tempo'] as const;
export type CardName = (typeof CARDS)[number];
export interface Prefs { theme: ThemeChoice; /** O tema de dia, quando se escurece sozinho. */ day: 'light' | 'misto'; size: number; contrast: boolean; calm: boolean; underline: boolean; cards: CardName[]; pin?: string; lens: boolean; /** Menu lateral só com ícones. */ rail: boolean; /** Poupar dados: 'auto' segue o que o aparelho pede. */ saver: 'auto' | 'sim' | 'nao'; /** Tamanho das fotografias que se enviam. */ send: 'alta' | 'leve'; /** Mais espaço entre as linhas. */ airy: boolean; /** Horas do tema «Só à noite». */ from: number; to: number; /** Mostrar o tempo que faz na tua terra. */ weather: boolean; /** Vibrar nos toques e avisos. */ feel: boolean; /** 'auto' alivia os efeitos quando o aparelho não aguenta. */ effects: 'auto' | 'tudo' | 'leve' }
const KEY = 'largo:preferencias';
export const START: Prefs = { theme: 'misto', day: 'misto', size: 100, contrast: false, calm: false, underline: false, cards: ['pedidos', 'contactos', 'aniversarios', 'eventos', 'tendencias'], lens: false, rail: false, saver: 'auto', weather: true, send: 'alta', airy: false, from: 20, to: 7, feel: true, effects: 'auto' };
const listeners = new Set<() => void>();
const s = stylex.create({
  root: { backgroundColor: c.wash, color: c.ink, accentColor: c.solid, caretColor: c.ink },
  light: { colorScheme: 'light' }, dark: { colorScheme: 'dark' },
  size: (pct: string) => ({ fontSize: pct }),
});
const read = (): Prefs => { try { return { ...START, ...JSON.parse((import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage).getItem(KEY) ?? '{}') as Partial<Prefs> }; } catch { return START; } };
let prefs = read(), saved = true;

/** Modo noturno: escuro entre as horas escolhidas, das 20h às 7h se nada se disser. */
export const night = (p: Pick<Prefs, 'from' | 'to'>, h = new Date().getHours()) => (p.from <= p.to ? h >= p.from && h < p.to : h >= p.from || h < p.to);
export const isDark = (p = prefs) => p.theme === 'dark' || (p.theme === 'noite' ? night(p) : p.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
/** O tema que está mesmo à vista. */
export const tone = (p = prefs, all = MORE_TONES): Tone => (!all ? 'misto' : isDark(p) ? 'dark' : p.theme === 'light' || p.theme === 'misto' ? p.theme : p.day);
const AFTER: Record<Tone, Tone> = { misto: 'dark', dark: 'light', light: 'misto' };
export const nextTone = (p = prefs) => AFTER[tone(p, true)];
export const setTone = (to: Tone) => setPrefs({ theme: to, ...(to !== 'dark' && { day: to }) });
export function applyPrefs() {
  const look = tone(), dark = look === 'dark', el = document.documentElement, css = stylex.props(s.root, dark ? s.dark : s.light, prefs.contrast && contrast, s.size(`${prefs.size}%`));
  el.className = css.className ?? ''; el.setAttribute('style', Object.entries(css.style ?? {}).map(([k, v]) => `${k}:${v}`).join(';'));
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', look === 'light' ? '#ededf0' : '#141414'); el.toggleAttribute('data-misto', look === 'misto');
  el.dataset.calmo = prefs.calm ? '1' : ''; el.dataset.sublinhado = prefs.underline ? '1' : ''; el.dataset.folga = prefs.airy ? '1' : ''; el.dataset.efeitos = prefs.effects;
}
export function setPrefs(change: Partial<Prefs>) {
  const next = { ...prefs, ...change }, run = () => { prefs = next; try { (import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage).setItem(KEY, JSON.stringify(prefs)); saved = true; } catch { saved = false; /* vale só nesta visita */ } applyPrefs(); listeners.forEach((l) => l()); };
  if (motor.theme && tone(next) !== tone()) motor.theme(run); else run();
}
export const getPrefs = () => prefs;
/** Resultado da última gravação. Consulta-se com usePrefs, que também notifica as tentativas. */
export const prefsSaved = () => saved;
/** Com a poupança ligada, os vídeos não arrancam sozinhos e as fotografias só vêm quando se toca. */
export const saving = (p = prefs) => p.saver === 'sim' || (p.saver === 'auto' && !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
export const usePrefs = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => prefs);
export function watchPrefs() { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyPrefs); setInterval(applyPrefs, 60_000); }
