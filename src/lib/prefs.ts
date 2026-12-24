// Preferências deste aparelho: aspeto, leitura e o que aparece na coluna da direita.
import * as stylex from '@stylexjs/stylex';
import { useSyncExternalStore } from 'react';
import { contrastDark, contrastLight, darkTheme, lightTheme } from '../theme/themes';
import { c } from '../theme/tokens.stylex';

export type ThemeChoice = 'auto' | 'light' | 'dark' | 'noite';
export const CARDS = ['pedidos', 'aniversarios', 'contactos', 'eventos', 'tendencias', 'grupos', 'tempo'] as const;
export type CardName = (typeof CARDS)[number];
export interface Prefs { theme: ThemeChoice; size: number; contrast: boolean; calm: boolean; underline: boolean; cards: CardName[]; pin?: string; lens: boolean; /** Menu lateral só com ícones. */ rail: boolean }
const KEY = 'largo:preferencias', START: Prefs = { theme: 'auto', size: 100, contrast: false, calm: false, underline: false, cards: ['pedidos', 'aniversarios', 'contactos', 'eventos', 'tendencias'], lens: false, rail: false };
const listeners = new Set<() => void>();
const s = stylex.create({
  root: { backgroundColor: c.wash, color: c.ink, accentColor: c.solid, caretColor: c.ink },
  light: { colorScheme: 'light' }, dark: { colorScheme: 'dark' },
  size: (pct: string) => ({ fontSize: pct }),
});
const read = (): Prefs => { try { return { ...START, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Prefs> }; } catch { return START; } };
let prefs = read();

/** Modo noturno: escuro das 20h às 7h. */
const night = () => { const h = new Date().getHours(); return h >= 20 || h < 7; };
export const isDark = (p = prefs) => p.theme === 'dark' || (p.theme === 'noite' ? night() : p.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
export function applyPrefs() {
  const dark = isDark(), el = document.documentElement, look = stylex.props(s.root, dark ? [darkTheme, s.dark] : [lightTheme, s.light], prefs.contrast && (dark ? contrastDark : contrastLight), s.size(`${prefs.size}%`));
  el.className = look.className ?? ''; el.setAttribute('style', Object.entries(look.style ?? {}).map(([k, v]) => `${k}:${v}`).join(';'));
  el.dataset.calmo = prefs.calm ? '1' : ''; el.dataset.sublinhado = prefs.underline ? '1' : '';
}
export function setPrefs(change: Partial<Prefs>) { prefs = { ...prefs, ...change }; try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* vale só nesta visita */ } applyPrefs(); listeners.forEach((l) => l()); }
export const getPrefs = () => prefs;
export const usePrefs = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => prefs);
export function watchPrefs() { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyPrefs); setInterval(applyPrefs, 60_000); }
