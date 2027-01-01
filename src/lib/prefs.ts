import {localState} from './workspaceStorage';
// Preferências deste aparelho: aspeto, leitura e o que aparece na coluna da direita.
import * as stylex from '@stylexjs/stylex';
import { useSyncExternalStore } from 'react';
import { contrast } from '../theme/themes';
import { c } from '../theme/tokens.stylex';
import { shine, sun } from './largo';
import { motor } from './motor';

/** O dia tem folha branca com o menu do lado a preto. O «claro» antigo ficou igual a esse, por isso só se escolhe entre claro e escuro. */
export type Tone = 'misto' | 'dark';
export type ThemeChoice = Tone | 'light' | 'auto' | 'noite' | 'sol';
export const CARDS = ['pedidos', 'contactos', 'aniversarios', 'eventos', 'tendencias', 'grupos', 'tempo'] as const;
export type CardName = (typeof CARDS)[number];
export interface Prefs { theme: ThemeChoice; /** Mudado à mão com o tema automático: vale até ele chegar lá sozinho. */ hold?: Tone | ''; /** O tema de dia, quando se escurece sozinho. */ day: 'light' | 'misto'; size: number; contrast: boolean; calm: boolean; underline: boolean; cards: CardName[]; pin?: string; lens: boolean; /** Poupar dados: 'auto' segue o que o aparelho pede. */ saver: 'auto' | 'sim' | 'nao'; /** Tamanho das fotografias que se enviam. */ send: 'alta' | 'leve'; /** Qualidade dos vídeos que se veem: 'auto' acompanha a rede. */ video: 'auto' | 'melhor' | 'leve'; /** Mais espaço entre as linhas. */ airy: boolean; /** Horas do tema «Só à noite». */ from: number; to: number; /** Mostrar o tempo que faz na tua terra. */ weather: boolean; /** Vibrar nos toques e avisos. */ feel: boolean; /** Sons curtos ao tocar. Só para quem os liga. */ sound?: boolean; /** 'auto' alivia os efeitos quando o aparelho não aguenta. */ effects: 'auto' | 'tudo' | 'leve' }
const KEY = 'largo:preferencias';
export const START: Prefs = { theme: 'misto', day: 'misto', size: 100, contrast: false, calm: false, underline: false, cards: ['pedidos', 'contactos', 'eventos'], lens: false, saver: 'auto', weather: true, send: 'alta', video: 'auto', airy: false, from: 20, to: 7, feel: true, effects: 'auto' };
const listeners = new Set<() => void>();
const s = stylex.create({
  root: { backgroundColor: c.wash, color: c.ink, accentColor: c.solid, caretColor: c.ink },
  light: { colorScheme: 'light' }, dark: { colorScheme: 'dark' },
  size: (pct: string) => ({ fontSize: pct }),
});
const store = () => (import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage);
const read = (): Prefs => { try { return { ...START, ...JSON.parse(store().getItem(KEY) ?? '{}') as Partial<Prefs> }; } catch { return START; } };
let prefs = read(), saved = true;

/** Modo noturno: escuro entre as horas escolhidas, das 20h às 7h se nada se disser. */
export const night = (p: Pick<Prefs, 'from' | 'to'>, h = new Date().getHours()) => (p.from <= p.to ? h >= p.from && h < p.to : h >= p.from || h < p.to);
/** O tema que muda sozinho: com o sol, com o aparelho ou a horas certas. */
export const AUTO = ['sol', 'auto', 'noite'] as const;
export const isAuto = (p: Pick<Prefs, 'theme'>): p is { theme: (typeof AUTO)[number] } => (AUTO as readonly string[]).includes(p.theme);
/** Já o sol se pôs, ou ainda não nasceu. */
export const sunless = (d = new Date()) => { const [rise, set] = sun(d), h = d.getHours() + d.getMinutes() / 60; return h < rise || h >= set; };
const natural = (p: Prefs) => p.theme === 'dark' || (p.theme === 'sol' ? sunless() : p.theme === 'noite' ? night(p) : p.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
export const isDark = (p = prefs) => (p.hold && isAuto(p) ? p.hold === 'dark' : natural(p));
/** O tema que está mesmo à vista. */
export const tone = (p = prefs): Tone => (isDark(p) ? 'dark' : 'misto');
export const nextTone = (p = prefs): Tone => (isDark(p) ? 'misto' : 'dark');
/** Trocar à mão. Com o tema automático não o desliga: fica assim até ele lá chegar sozinho. */
export const setTone = (to: Tone) => setPrefs(isAuto(prefs) ? { hold: natural(prefs) === (to === 'dark') ? '' : to } : { theme: to, hold: '' });
export function applyPrefs() {
  const look = tone(), dark = look === 'dark', el = document.documentElement, css = stylex.props(s.root, dark ? s.dark : s.light, prefs.contrast && contrast, s.size(`${prefs.size}%`));
  el.className = css.className ?? ''; el.setAttribute('style', Object.entries(css.style ?? {}).map(([k, v]) => `${k}:${v}`).join(';'));
  el.toggleAttribute('data-misto', look === 'misto');
  // O ecrã de abertura marca a página como escura, e essa marca vale mais do que o tema: sem isto, quem abria no escuro não conseguia passar ao claro.
  const { abre } = el.dataset; if (abre) el.dataset.abre = abre.replace(/ escura\b/, '') + (dark ? ' escura' : '');
  // A barra do telemóvel acompanha a moldura.
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(el).getPropertyValue('--alvor').trim() || (dark ? '#0a1126' : '#eff4ff'));
  // O ecrã de abertura (arranque.js) não sabe a que horas anda o sol: fica-lhe dito.
  if (prefs.theme === 'sol') try { store().setItem('largo:sol', JSON.stringify(sun(new Date()))); } catch { /* abre no claro */ }
  el.dataset.calmo = prefs.calm ? '1' : ''; el.dataset.sublinhado = prefs.underline ? '1' : ''; el.dataset.folga = prefs.airy ? '1' : ''; el.dataset.efeitos = prefs.effects;
}
export function setPrefs(change: Partial<Prefs>) {
  const next = { ...prefs, ...change }, run = () => { prefs = next; try { store().setItem(KEY, JSON.stringify(prefs)); saved = true; } catch { saved = false; /* vale só nesta visita */ } applyPrefs(); listeners.forEach((l) => l()); };
  if (motor.theme && tone(next) !== tone()) motor.theme(run); else run();
}
export const getPrefs = () => prefs;
/** Resultado da última gravação. Consulta-se com usePrefs, que também notifica as tentativas. */
export const prefsSaved = () => saved;
/** Com a poupança ligada, os vídeos não arrancam sozinhos e as fotografias só vêm quando se toca. */
export const saving = (p = prefs) => p.saver === 'sim' || (p.saver === 'auto' && !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
/** Com pouca rede, ou a poupar, os vídeos vêm na cópia leve. */
export const lightVideo = (p = prefs) => { if (p.video !== 'auto') return p.video === 'leve'; const net = (navigator as Navigator & { connection?: { effectiveType?: string; downlink?: number } }).connection; return saving(p) || /^(slow-2g|2g|3g)$/.test(net?.effectiveType ?? '') || (net?.downlink ?? 9) < 1.5; };
export const usePrefs = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => prefs);
/** De minuto a minuto: se o tema automático já chegou ao que se escolheu à mão, a escolha deixa de contar; se mudou, a mudança vê-se. */
export function watchPrefs() {
  let seen = tone();
  const turn = () => { shine(); if (prefs.hold && (!isAuto(prefs) || (prefs.hold === 'dark') === natural(prefs))) setPrefs({ hold: '' }); const now = tone(); if (now === seen || !motor.theme) applyPrefs(); else motor.theme(applyPrefs); seen = now; };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', turn); setInterval(turn, 60_000);
}
