// O que ajuda a ler um texto comprido: o tamanho da letra, a leitura em voz alta e a impressão.
import { ALargeSmall, Printer, Square, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { t } from '../lib/i18n';
import { Button } from '../ui/controls';
import './leitura.css';

export const SIZES = ['normal', 'grande', 'maior'] as const;
export type Size = (typeof SIZES)[number];
/** O texto da página aos bocados: uma frase comprida de mais faz calar a voz a meio em vários aparelhos. */
export function pieces(root: HTMLElement) {
  const list = [...root.querySelectorAll<HTMLElement>('h2, h3, p, li, dt, dd')].filter((k) => !k.closest('nav, form, button, pre, [data-calado]') && !k.querySelector('p, li')).map((k) => (k.textContent ?? '').replace(/\s*#$/, '').replace(/\s+/g, ' ').trim()).filter(Boolean);
  return list.flatMap((k) => k.match(/.{1,220}(?:[.;:!?]\s|\s|$)/g) ?? []).map((k) => k.trim()).filter(Boolean);
}
export function Leitura({ text, size, onSize, voice: aloud }: { /** Falso onde há dados de quem está a ler: a voz de alguns navegadores é feita fora do aparelho. */ voice: boolean; text: RefObject<HTMLElement | null>; size: Size; onSize: (v: Size) => void }) {
  const [on, setOn] = useState(false), [fail, setFail] = useState(false), turn = useRef(0), can = aloud && 'speechSynthesis' in window;
  const stop = () => { turn.current++; if (can) speechSynthesis.cancel(); setOn(false); };
  useEffect(() => () => { turn.current++; if ('speechSynthesis' in window) speechSynthesis.cancel(); }, []);
  const read = () => {
    const list = text.current ? pieces(text.current) : [], v = speechSynthesis; if (!list.length) return;
    v.cancel(); const mine = ++turn.current, voice = v.getVoices().find((k) => k.lang.replace('_', '-') === 'pt-PT') ?? v.getVoices().find((k) => k.lang.startsWith('pt')); setOn(true); setFail(false);
    const next = (i: number) => { if (mine !== turn.current) return; const part = list[i]; if (part === undefined) { setOn(false); return; } const say = new SpeechSynthesisUtterance(part); say.lang = 'pt-PT'; if (voice) say.voice = voice; say.onend = () => next(i + 1); say.onerror = (e) => { if (mine === turn.current) { setOn(false); setFail(e.error !== 'canceled' && e.error !== 'interrupted'); } }; v.speak(say); };
    next(0);
  };
  return <><Button small icon={ALargeSmall} aria-label={t('Tamanho do texto: {size}. Mudar', { size: t(size) })} onClick={() => onSize(SIZES[(SIZES.indexOf(size) + 1) % SIZES.length]!)}>{size === 'normal' ? t('Letra maior') : size === 'grande' ? t('Ainda maior') : t('Letra normal')}</Button>
    {can && <Button small icon={on ? Square : Volume2} aria-pressed={on} onClick={on ? stop : read}>{on ? t('Parar') : t('Ouvir')}</Button>}
    <Button small icon={Printer} onClick={() => print()}>{t('Imprimir')}</Button>
    {fail && <small role="alert">{t('Este aparelho não consegue ler em voz alta.')}</small>}</>;
}
