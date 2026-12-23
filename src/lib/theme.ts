import * as stylex from '@stylexjs/stylex';
import { useSyncExternalStore } from 'react';
import { darkTheme, lightTheme } from '../theme/themes';
import { c } from '../theme/tokens.stylex';

export type ThemeChoice = 'auto' | 'light' | 'dark';
const KEY = 'largo:tema';
const listeners = new Set<() => void>();

const s = stylex.create({
  root: {
    backgroundColor: c.wash, color: c.ink, accentColor: c.solid, caretColor: c.ink,
    colorScheme: { default: 'light', '@media (prefers-color-scheme: dark)': 'dark' },
  },
  light: { colorScheme: 'light' },
  dark: { colorScheme: 'dark' },
});

const read = (): ThemeChoice => {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'auto';
  } catch { return 'auto'; }
};
let choice = read();

export function applyTheme() {
  const { className = '' } = stylex.props(
    s.root, choice === 'light' && [lightTheme, s.light], choice === 'dark' && [darkTheme, s.dark]);
  document.documentElement.className = className;
}

export function setTheme(next: ThemeChoice) {
  choice = next;
  try { localStorage.setItem(KEY, next); } catch { /* navegação privada: vale só nesta visita */ }
  applyTheme();
  listeners.forEach((l) => l());
}

export const useThemeChoice = () =>
  useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => choice);

export const isDark = (t: ThemeChoice) =>
  t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
